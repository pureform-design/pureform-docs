import { describe, expect, it, vi } from "vitest";

import {
    buildLlmProviderLinks,
    buildPageMarkdownUrl,
    createBrowserAskAiClient,
    createFetchAskAiClient,
    formatAskAiSseEvent,
    getBrowserAiAvailability,
    isAskAiClientSupported,
    isBrowserAiAvailable,
    parseAskAiSseBuffer,
    resolveAskAiClient,
    type AskAiClient,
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

    it("builds default open links, omitting source when editSource/sourceUrl is absent", () => {
        const withoutSource = buildLlmProviderLinks({
            markdownUrl: "https://docs.example.com/docs/intro.md",
            pageTitle: "Introduction",
        });

        expect(withoutSource.map((l) => l.id)).toEqual([
            "markdown",
            "scira",
            "chatgpt",
            "claude",
            "cursor",
        ]);
        expect(withoutSource[0]?.href).toBe(
            "https://docs.example.com/docs/intro.md",
        );

        const withGithub = buildLlmProviderLinks({
            markdownUrl: "https://docs.example.com/docs/intro.md",
            pageTitle: "Introduction",
            sourceUrl: "https://github.com/org/repo/blob/main/docs/intro.mdx",
        });
        expect(withGithub.map((l) => l.id)).toEqual([
            "source",
            "markdown",
            "scira",
            "chatgpt",
            "claude",
            "cursor",
        ]);
        expect(withGithub[0]?.label).toBe("Open in GitHub");
        expect(withGithub[0]?.icon).toBe("github");
        expect(withGithub[0]?.href).toBe(
            "https://github.com/org/repo/blob/main/docs/intro.mdx",
        );

        const withGitlab = buildLlmProviderLinks({
            markdownUrl: "https://docs.example.com/docs/intro.md",
            pageTitle: "Introduction",
            editSource: {
                url: "https://gitlab.com/org/repo/-/edit/main/docs/intro.mdx",
                openLabel: "Open in GitLab",
                provider: "gitlab",
            },
        });
        expect(withGitlab[0]?.label).toBe("Open in GitLab");
        expect(withGitlab[0]?.icon).toBe("gitlab");
        const chatgpt = withGithub.find((l) => l.id === "chatgpt");
        expect(chatgpt?.href).toContain("https://chatgpt.com/?q=");
        expect(decodeURIComponent(chatgpt?.href ?? "")).toContain(
            "https://docs.example.com/docs/intro.md",
        );
        const claude = withGithub.find((l) => l.id === "claude");
        expect(claude?.href).toContain("https://claude.ai/new?q=");
    });

    it("supports picking preset IDs and mixing custom provider presets", () => {
        const links = buildLlmProviderLinks({
            markdownUrl: "https://docs.example.com/docs/intro.md",
            providers: [
                "markdown",
                "claude",
                {
                    id: "perplexity",
                    label: "Open in Perplexity",
                    buildUrl: ({ prompt }) =>
                        `https://www.perplexity.ai/search?q=${encodeURIComponent(prompt)}`,
                },
            ],
        });

        expect(links.map((l) => l.id)).toEqual([
            "markdown",
            "claude",
            "perplexity",
        ]);
        expect(links[2]?.href).toContain("https://www.perplexity.ai/search?q=");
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
        expect(client.metadata?.runtime).toBe("browser");
        expect(await client.getStatus?.()).toMatchObject({
            state: "unavailable",
        });
        await expect(
            client.ask({ messages: [{ role: "user", content: "Hi" }] }),
        ).rejects.toThrow("LanguageModel");
    });

    it("exposes server runtime metadata and ready status on createFetchAskAiClient", async () => {
        const client = createFetchAskAiClient({
            endpoint: "/api/ai",
            label: "Docs Cloud AI",
        });
        expect(client.metadata).toEqual({
            runtime: "server",
            label: "Docs Cloud AI",
        });
        expect(await client.getStatus?.()).toEqual({ state: "ready" });
    });

    it("reports needs-download status and streams download progress during prepare()", async () => {
        const destroy = vi.fn<() => void>();
        let currentAvailability: "downloadable" | "available" = "downloadable";
        const factory: BrowserLanguageModelFactory = {
            availability: async () => currentAvailability,
            create: async (opts) => {
                opts?.monitor?.({
                    addEventListener(type, listener) {
                        if (type === "downloadprogress") {
                            listener({ loaded: 0.45 });
                            listener({ loaded: 100, total: 100 });
                        }
                    },
                });
                currentAvailability = "available";
                return {
                    promptStreaming: () => ({
                        async *[Symbol.asyncIterator]() {
                            yield "Ready";
                        },
                    }),
                    destroy,
                };
            },
        };

        const client = createBrowserAskAiClient({
            languageModel: factory,
            downloadSize: "~1.5 GB",
        });

        expect(await client.getStatus?.()).toMatchObject({
            state: "needs-download",
            downloadSize: "~1.5 GB",
        });

        const progressEvents: number[] = [];
        const finalStatus = await client.prepare?.({
            onProgress(status) {
                if (
                    status.state === "downloading" &&
                    status.progress !== undefined
                ) {
                    progressEvents.push(status.progress);
                }
            },
        });

        expect(progressEvents).toEqual([0, 0.45, 1]);
        expect(finalStatus).toEqual({ state: "ready" });
        expect(destroy).toHaveBeenCalledTimes(1);
        expect(await client.getStatus?.()).toEqual({ state: "ready" });
    });

    it("resolves the first supported AskAiClient in order and returns undefined when none are supported", async () => {
        const makeStub = (
            label: string,
            supported: boolean,
        ): AskAiClient & {
            readonly getStatus: ReturnType<
                typeof vi.fn<NonNullable<AskAiClient["getStatus"]>>
            >;
        } => ({
            metadata: { runtime: "client", label },
            isSupported: async () => supported,
            getStatus: vi.fn<NonNullable<AskAiClient["getStatus"]>>(
                async () => ({ state: "ready" as const }),
            ),
            ask: vi.fn<AskAiClient["ask"]>(async () => ({
                text: "",
                citations: [],
            })),
        });

        const unsupportedBrowser = makeStub("Browser AI", false);
        const supportedWebLlm = makeStub("WebLLM", true);
        const supportedBrowser = makeStub("Browser AI", true);

        expect(
            await resolveAskAiClient([supportedBrowser, supportedWebLlm]),
        ).toBe(supportedBrowser);
        expect(
            await resolveAskAiClient([unsupportedBrowser, supportedWebLlm]),
        ).toBe(supportedWebLlm);
        expect(unsupportedBrowser.getStatus).not.toHaveBeenCalled();
        expect(supportedWebLlm.getStatus).not.toHaveBeenCalled();

        expect(
            await resolveAskAiClient([
                unsupportedBrowser,
                makeStub("WebLLM", false),
            ]),
        ).toBeUndefined();

        const statusOnlyUnavailable: AskAiClient = {
            getStatus: async () => ({ state: "unavailable" }),
            ask: vi.fn<AskAiClient["ask"]>(async () => ({
                text: "",
                citations: [],
            })),
        };
        expect(await isAskAiClientSupported(statusOnlyUnavailable)).toBe(false);
    });
});
