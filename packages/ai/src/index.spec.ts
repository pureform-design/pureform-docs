import {
    createDocsSource,
    createFetchAskAiClient,
    type AskAiStreamEvent,
} from "@pureform-docs/core";
import { MockLanguageModelV3, simulateReadableStream } from "ai/test";
import { describe, expect, it } from "vitest";

import {
    createDocsAiHandler,
    createDocsMcpHandler,
    retrieveDocsContext,
} from "./index.js";

function createTestSource() {
    return createDocsSource({
        baseUrl: "/docs",
        pages: [
            {
                filePath: "index.mdx",
                frontmatter: {
                    title: "Introduction",
                    description: "Overview of Pureform Docs",
                },
                toc: [],
                markdown:
                    "# Introduction\n\nPureform Docs is a documentation framework built on Pureform and Solid/React.",
                load: async () => ({ default: () => null }),
            },
            {
                filePath: "reference/configuration.mdx",
                frontmatter: {
                    title: "Configuration",
                    description: "Configure pureformDocs Vite plugin options",
                },
                toc: [],
                markdown:
                    "# Configuration\n\nEnable `linkCheck: { onBrokenLinks: 'error' }` in `vite.config.ts` to fail builds on broken links.",
                load: async () => ({ default: () => null }),
            },
        ],
    });
}

function createMockStreamModel(chunks: readonly string[]) {
    return new MockLanguageModelV3({
        doStream: async () => ({
            stream: simulateReadableStream({
                chunks: [
                    { type: "text-start", id: "t1" },
                    ...chunks.map((delta) => ({
                        type: "text-delta" as const,
                        id: "t1",
                        delta,
                    })),
                    { type: "text-end", id: "t1" },
                    {
                        type: "finish",
                        finishReason: { unified: "stop", raw: undefined },
                        usage: {
                            inputTokens: {
                                total: 10,
                                noCache: 10,
                                cacheRead: undefined,
                                cacheWrite: undefined,
                            },
                            outputTokens: {
                                total: 5,
                                text: 5,
                                reasoning: undefined,
                            },
                        },
                    },
                ],
            }),
        }),
    });
}

describe("retrieveDocsContext", () => {
    it("retrieves matching docs pages and trims to maxContextChars", async () => {
        const source = createTestSource();
        const ctx = await retrieveDocsContext(
            source,
            "linkCheck broken links",
            {
                maxContextChars: 600,
            },
        );

        expect(ctx.citations.length).toBeGreaterThan(0);
        expect(ctx.citations[0]?.url).toBe("/docs/reference/configuration");
        expect(ctx.formattedContext).toContain("onBrokenLinks");
    });
});

describe("createDocsAiHandler", () => {
    it("streams citations and text deltas compatible with createFetchAskAiClient", async () => {
        const source = createTestSource();
        const model = createMockStreamModel([
            "Set `linkCheck: { onBrokenLinks: 'error' }` ",
            "in [Configuration](/docs/reference/configuration).",
        ]);
        const handler = createDocsAiHandler({ source, model });

        const client = createFetchAskAiClient({
            endpoint: "http://localhost/api/ai",
            fetchImpl: async (input, init) => handler(new Request(input, init)),
        });

        const events: AskAiStreamEvent[] = [];
        const result = await client.ask(
            {
                messages: [
                    {
                        role: "user",
                        content: "How do I fail builds on broken links?",
                    },
                ],
            },
            { onEvent: (e) => events.push(e) },
        );

        expect(result.citations[0]?.url).toBe("/docs/reference/configuration");
        expect(result.text).toContain("onBrokenLinks");
        expect(events[0]?.type).toBe("citations");
        expect(events[events.length - 1]?.type).toBe("done");
    });

    it("rejects non-POST requests and invalid or oversized payloads", async () => {
        const source = createTestSource();
        const model = createMockStreamModel(["ok"]);
        const handler = createDocsAiHandler({
            source,
            model,
            maxMessageChars: 20,
        });

        const getRes = await handler(
            new Request("http://localhost/api/ai", { method: "GET" }),
        );
        expect(getRes.status).toBe(405);

        const emptyRes = await handler(
            new Request("http://localhost/api/ai", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ messages: [] }),
            }),
        );
        expect(emptyRes.status).toBe(400);

        const longRes = await handler(
            new Request("http://localhost/api/ai", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    messages: [
                        {
                            role: "user",
                            content:
                                "This message is definitely longer than twenty characters",
                        },
                    ],
                }),
            }),
        );
        expect(longRes.status).toBe(400);
    });
});

describe("createDocsMcpHandler", () => {
    async function callRpc(
        handler: (req: Request) => Promise<Response>,
        body: unknown,
    ) {
        const res = await handler(
            new Request("http://localhost/api/mcp", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    accept: "application/json, text/event-stream",
                },
                body: JSON.stringify(body),
            }),
        );
        return { status: res.status, json: await res.json() };
    }

    it("handles initialize, tools/list, list_docs, search_docs, and get_doc_page", async () => {
        const handler = createDocsMcpHandler({
            source: createTestSource(),
            name: "pureform-docs-test",
        });

        const init = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: {
                protocolVersion: "2025-03-26",
                capabilities: {},
                clientInfo: { name: "test-client", version: "1.0.0" },
            },
        });
        expect(init.status).toBe(200);
        expect(init.json.result.serverInfo.name).toBe("pureform-docs-test");

        const tools = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 2,
            method: "tools/list",
        });
        const names = tools.json.result.tools.map(
            (t: { name: string }) => t.name,
        );
        expect(names).toEqual(["list_docs", "search_docs", "get_doc_page"]);

        const listed = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 3,
            method: "tools/call",
            params: { name: "list_docs", arguments: {} },
        });
        expect(listed.json.result.content[0].text).toContain("Configuration");

        const searched = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 4,
            method: "tools/call",
            params: {
                name: "search_docs",
                arguments: { query: "linkCheck" },
            },
        });
        expect(searched.json.result.content[0].text).toContain(
            "/docs/reference/configuration",
        );

        const page = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 5,
            method: "tools/call",
            params: {
                name: "get_doc_page",
                arguments: { url: "/docs/reference/configuration" },
            },
        });
        expect(page.json.result.content[0].text).toContain("onBrokenLinks");
    });

    it("returns errors for unknown methods, unknown tools, and invalid arguments", async () => {
        const handler = createDocsMcpHandler({ source: createTestSource() });

        const unknownMethod = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 10,
            method: "does/not/exist",
        });
        expect(unknownMethod.json.error.code).toBe(-32601);

        const unknownTool = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 11,
            method: "tools/call",
            params: { name: "nope", arguments: {} },
        });
        expect(unknownTool.json.result.isError).toBe(true);

        const invalidArgs = await callRpc(handler, {
            jsonrpc: "2.0",
            id: 12,
            method: "tools/call",
            params: { name: "search_docs", arguments: { query: "" } },
        });
        expect(invalidArgs.json.result.isError).toBe(true);
    });
});
