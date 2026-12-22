import { describe, expect, it, vi } from "vitest";

import {
    buildLlmProviderLinks,
    buildPageMarkdownUrl,
    createBrowserAskAiClient,
    createFetchAskAiClient,
    formatAskAiSseEvent,
    getBrowserAiAvailability,
    isBrowserAiAvailable,
    parseAskAiSseBuffer,
    type AskAiStreamEvent,
    type BrowserLanguageModelFactory,
} from "./ai.js";

describe("LLM URL helpers", () => {
    it("resolves page markdown URLs with and without siteUrl", () => {
        expect(buildPageMarkdownUrl("/docs/getting-started")).toBe(
            "/docs/getting-started.md",
        );
        expect(buildPageMarkdownUrl("/")).toBe("/index.md");
        expect(
            buildPageMarkdownUrl("/docs/getting-started/", {
                siteUrl: "https://docs.example.com/",
            }),
        ).toBe("https://docs.example.com/docs/getting-started.md");
    });

    it("builds default ChatGPT and Claude provider links", () => {
        const links = buildLlmProviderLinks({
            markdownUrl: "https://docs.example.com/docs/intro.md",
            pageTitle: "Introduction",
        });

        expect(links.map((l) => l.id)).toEqual(["chatgpt", "claude"]);
        expect(links[0]?.href).toContain("https://chatgpt.com/?q=");
        expect(decodeURIComponent(links[0]?.href ?? "")).toContain(
            "https://docs.example.com/docs/intro.md",
        );
        expect(links[1]?.href).toContain("https://claude.ai/new?q=");
    });
});

describe("AskAi SSE framing & fetch client", () => {
    it("parses chunked SSE buffers and preserves trailing partial frames", () => {
        const full =
            formatAskAiSseEvent({
                type: "citations",
                citations: [{ title: "Intro", url: "/docs/intro" }],
            }) + formatAskAiSseEvent({ type: "text", delta: "Hello" });

        const splitAt = full.length - 6;
        const first = parseAskAiSseBuffer(full.slice(0, splitAt));
        expect(first.events).toHaveLength(1);
        expect(first.events[0]?.type).toBe("citations");
        expect(first.remainder.length).toBeGreaterThan(0);

        const second = parseAskAiSseBuffer(
            first.remainder + full.slice(splitAt),
        );
        expect(second.events).toEqual([{ type: "text", delta: "Hello" }]);
        expect(second.remainder).toBe("");
    });

    it("streams citations and text deltas via createFetchAskAiClient", async () => {
        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(
                    encoder.encode(
                        formatAskAiSseEvent({
                            type: "citations",
                            citations: [
                                {
                                    title: "Configuration",
                                    url: "/docs/reference/configuration",
                                },
                            ],
                        }),
                    ),
                );
                controller.enqueue(
                    encoder.encode(
                        formatAskAiSseEvent({
                            type: "text",
                            delta: "Enable linkCheck",
                        }),
                    ),
                );
                controller.enqueue(
                    encoder.encode(
                        formatAskAiSseEvent({
                            type: "text",
                            delta: " in vite.config.ts.",
                        }),
                    ),
                );
                controller.enqueue(
                    encoder.encode(formatAskAiSseEvent({ type: "done" })),
                );
                controller.close();
            },
        });

        const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
            new Response(stream, {
                status: 200,
                headers: { "content-type": "text/event-stream" },
            }),
        );

        const client = createFetchAskAiClient({
            endpoint: "/api/ai",
            fetchImpl,
        });

        const seen: AskAiStreamEvent[] = [];
        const result = await client.ask(
            {
                messages: [{ role: "user", content: "How to check links?" }],
            },
            { onEvent: (e) => seen.push(e) },
        );

        expect(result.text).toBe("Enable linkCheck in vite.config.ts.");
        expect(result.citations).toEqual([
            { title: "Configuration", url: "/docs/reference/configuration" },
        ]);
        expect(seen.map((e) => e.type)).toEqual([
            "citations",
            "text",
            "text",
            "done",
        ]);
    });

    it("throws structured server error messages on non-2xx responses", async () => {
        const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
            new Response(JSON.stringify({ error: "Message too long" }), {
                status: 400,
                headers: { "content-type": "application/json" },
            }),
        );

        const client = createFetchAskAiClient({ fetchImpl });
        await expect(
            client.ask({ messages: [{ role: "user", content: "hi" }] }),
        ).rejects.toThrow("Message too long");
    });

    it("detects browser LanguageModel availability and streams grounded answers", async () => {
        const destroy = vi.fn<() => void>();
        const create = vi.fn<BrowserLanguageModelFactory["create"]>(
            async () => ({
                promptStreaming: () => ({
                    async *[Symbol.asyncIterator]() {
                        yield "Use ";
                        yield "createBrowserAskAiClient().";
                    },
                }),
                destroy,
            }),
        );
        const factory: BrowserLanguageModelFactory = {
            availability: async () => "available",
            create,
        };

        expect(await getBrowserAiAvailability(factory)).toBe("available");
        expect(await isBrowserAiAvailable(factory)).toBe(true);

        const client = createBrowserAskAiClient({
            languageModel: factory,
            siteTitle: "Pureform Docs",
            searchClient: {
                search: async () => [
                    {
                        id: "/docs/ai",
                        url: "/docs/ai",
                        title: "AI & MCP",
                        content: "Client-side Prompt API support.",
                        type: "page",
                        score: 1,
                    },
                ],
            },
        });

        const seen: AskAiStreamEvent[] = [];
        const result = await client.ask(
            { messages: [{ role: "user", content: "How does SPA AI work?" }] },
            { onEvent: (e) => seen.push(e) },
        );

        expect(result.text).toBe("Use createBrowserAskAiClient().");
        expect(result.citations).toEqual([
            { title: "AI & MCP", url: "/docs/ai" },
        ]);
        expect(seen.map((e) => e.type)).toEqual([
            "citations",
            "text",
            "text",
            "done",
        ]);
        expect(destroy).toHaveBeenCalledTimes(1);
    });

    it("normalizes legacy capabilities and cumulative streaming chunks", async () => {
        const factory: BrowserLanguageModelFactory = {
            capabilities: async () => ({ available: "readily" }),
            create: async () => ({
                promptStreaming: () => ({
                    async *[Symbol.asyncIterator]() {
                        yield "Hello";
                        yield "Hello world";
                    },
                }),
            }),
        };

        expect(await getBrowserAiAvailability(factory)).toBe("available");

        const client = createBrowserAskAiClient({ languageModel: factory });
        const deltas: string[] = [];
        const result = await client.ask(
            { messages: [{ role: "user", content: "Say hello" }] },
            {
                onEvent: (e) => {
                    if (e.type === "text") deltas.push(e.delta);
                },
            },
        );

        expect(deltas).toEqual(["Hello", " world"]);
        expect(result.text).toBe("Hello world");
    });

    it("reports unavailable when browser LanguageModel is absent", async () => {
        expect(await getBrowserAiAvailability()).toBe("unavailable");
        expect(await isBrowserAiAvailable()).toBe(false);

        const client = createBrowserAskAiClient();
        await expect(
            client.ask({ messages: [{ role: "user", content: "Hi" }] }),
        ).rejects.toThrow("LanguageModel");
    });
});
