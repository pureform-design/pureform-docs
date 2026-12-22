import { normalizeUrl } from "./nav.js";
import type { SearchClient } from "./types.js";

export type AskAiRole = "user" | "assistant";

export interface AskAiCitation {
    readonly title: string;
    readonly url: string;
    readonly description?: string | undefined;
    readonly heading?: string | undefined;
}

export interface AskAiMessage {
    readonly id?: string | undefined;
    readonly role: AskAiRole;
    readonly content: string;
    readonly citations?: readonly AskAiCitation[] | undefined;
}

export interface AskAiRequest {
    readonly messages: readonly Pick<AskAiMessage, "role" | "content">[];
    readonly locale?: string | undefined;
    readonly version?: string | undefined;
    readonly currentUrl?: string | undefined;
}

export type AskAiStreamEvent =
    | {
          readonly type: "citations";
          readonly citations: readonly AskAiCitation[];
      }
    | { readonly type: "text"; readonly delta: string }
    | { readonly type: "error"; readonly message: string }
    | { readonly type: "done" };

export interface AskAiClient {
    ask(
        request: AskAiRequest,
        options?: {
            readonly signal?: AbortSignal | undefined;
            readonly onEvent?: ((event: AskAiStreamEvent) => void) | undefined;
        },
    ): Promise<{
        readonly text: string;
        readonly citations: readonly AskAiCitation[];
    }>;
}

export interface LlmProviderLink {
    readonly id: string;
    readonly label: string;
    readonly href: string;
}

export interface LlmProviderPreset {
    readonly id: string;
    readonly label: string;
    readonly buildUrl: (prompt: string, markdownUrl: string) => string;
}

export interface BuildLlmProviderLinksOptions {
    /** Absolute or site-relative URL to the page's Markdown source (e.g. `https://docs.example.com/docs/intro.md`). */
    readonly markdownUrl: string;
    /** Optional page title included in the default prompt. */
    readonly pageTitle?: string | undefined;
    /** Custom prompt text sent to external AI providers. */
    readonly prompt?: string | undefined;
    /** Optional custom provider presets overriding the defaults (ChatGPT & Claude). */
    readonly providers?: readonly LlmProviderPreset[] | undefined;
}

export const DEFAULT_LLM_PROVIDERS: readonly LlmProviderPreset[] = [
    {
        id: "chatgpt",
        label: "Open in ChatGPT",
        buildUrl: (prompt) =>
            `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`,
    },
    {
        id: "claude",
        label: "Open in Claude",
        buildUrl: (prompt) =>
            `https://claude.ai/new?q=${encodeURIComponent(prompt)}`,
    },
];

/**
 * Resolve the `.md` URL for a documentation page URL, optionally prefixed with `siteUrl`.
 */
export function buildPageMarkdownUrl(
    pageUrl: string,
    options: {
        readonly siteUrl?: string | undefined;
        readonly markdownExtension?: string | undefined;
    } = {},
): string {
    const ext = options.markdownExtension ?? ".md";
    const clean = normalizeUrl(pageUrl);
    const mdPath = clean === "/" ? `/index${ext}` : `${clean}${ext}`;
    if (!options.siteUrl) return mdPath;
    const trimmed = options.siteUrl.replace(/\/+$/, "");
    return `${trimmed}${mdPath.startsWith("/") ? mdPath : `/${mdPath}`}`;
}

/**
 * Build external "Open in ChatGPT / Claude / ..." links pre-filled with a prompt referencing the page's Markdown URL.
 */
export function buildLlmProviderLinks(
    options: BuildLlmProviderLinksOptions,
): readonly LlmProviderLink[] {
    const providers = options.providers ?? DEFAULT_LLM_PROVIDERS;
    const titleHint = options.pageTitle ? ` ("${options.pageTitle}")` : "";
    const prompt =
        options.prompt ??
        `Read ${options.markdownUrl}${titleHint} and help me answer questions about it.`;

    return providers.map((provider) => ({
        id: provider.id,
        label: provider.label,
        href: provider.buildUrl(prompt, options.markdownUrl),
    }));
}

/**
 * Format an `AskAiStreamEvent` as a Server-Sent Event frame.
 */
export function formatAskAiSseEvent(event: AskAiStreamEvent): string {
    return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Parse a buffered SSE stream string into complete `AskAiStreamEvent` objects plus any trailing incomplete buffer.
 */
export function parseAskAiSseBuffer(buffer: string): {
    readonly events: readonly AskAiStreamEvent[];
    readonly remainder: string;
} {
    const events: AskAiStreamEvent[] = [];
    const normalized = buffer.replace(/\r\n/g, "\n");
    const frames = normalized.split("\n\n");
    const remainder = frames.pop() ?? "";

    for (const frame of frames) {
        const dataLines: string[] = [];
        for (const line of frame.split("\n")) {
            if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trimStart());
            }
        }
        if (dataLines.length === 0) continue;
        const raw = dataLines.join("\n").trim();
        if (!raw || raw === "[DONE]") continue;
        try {
            const parsed = JSON.parse(raw) as AskAiStreamEvent;
            if (parsed && typeof parsed.type === "string") {
                events.push(parsed);
            }
        } catch {
            // Ignore malformed SSE JSON frames.
        }
    }

    return { events, remainder };
}

export interface FetchAskAiClientOptions {
    /** Endpoint URL for `createDocsAiHandler` (defaults to `"/api/ai"`). */
    readonly endpoint?: string | undefined;
    readonly headers?: Readonly<Record<string, string>> | undefined;
    readonly fetchImpl?: typeof fetch | undefined;
}

/**
 * Create a browser/edge-compatible `AskAiClient` that streams SSE events from `createDocsAiHandler`.
 */
export function createFetchAskAiClient(
    options: FetchAskAiClientOptions = {},
): AskAiClient {
    const endpoint = options.endpoint ?? "/api/ai";
    const fetchFn = options.fetchImpl ?? fetch;

    return {
        async ask(request, callOptions) {
            const response = await fetchFn(endpoint, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    accept: "text/event-stream",
                    ...options.headers,
                },
                body: JSON.stringify(request),
                ...(callOptions?.signal ? { signal: callOptions.signal } : {}),
            });

            if (!response.ok) {
                let message = `AI request failed with status ${response.status}`;
                try {
                    const errBody = (await response.json()) as {
                        readonly error?: string;
                    };
                    if (typeof errBody.error === "string" && errBody.error) {
                        message = errBody.error;
                    }
                } catch {
                    // Fall back to HTTP status message.
                }
                throw new Error(message);
            }

            let text = "";
            let citations: readonly AskAiCitation[] = [];

            const handleEvent = (event: AskAiStreamEvent) => {
                if (event.type === "citations") {
                    citations = event.citations;
                } else if (event.type === "text") {
                    text += event.delta;
                } else if (event.type === "error") {
                    callOptions?.onEvent?.(event);
                    throw new Error(event.message);
                }
                callOptions?.onEvent?.(event);
            };

            if (!response.body) {
                const raw = await response.text();
                const parsed = parseAskAiSseBuffer(`${raw}\n\n`);
                for (const event of parsed.events) {
                    handleEvent(event);
                }
                return { text, citations };
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    const parsed = parseAskAiSseBuffer(buffer);
                    buffer = parsed.remainder;
                    for (const event of parsed.events) {
                        handleEvent(event);
                    }
                }
                buffer += decoder.decode();
                if (buffer.trim()) {
                    const parsed = parseAskAiSseBuffer(`${buffer}\n\n`);
                    for (const event of parsed.events) {
                        handleEvent(event);
                    }
                }
            } finally {
                reader.releaseLock();
            }

            return { text, citations };
        },
    };
}

export type BrowserAiAvailability =
    | "available"
    | "downloadable"
    | "downloading"
    | "unavailable";

export interface BrowserLanguageModelPromptMessage {
    readonly role: "system" | "user" | "assistant";
    readonly content: string;
}

export interface BrowserLanguageModelSession {
    promptStreaming(
        input: string,
        options?: { readonly signal?: AbortSignal | undefined },
    ): ReadableStream<string> | AsyncIterable<string>;
    prompt?(
        input: string,
        options?: { readonly signal?: AbortSignal | undefined },
    ): Promise<string>;
    destroy?(): void;
}

export interface BrowserLanguageModelCreateOptions {
    readonly initialPrompts?:
        | readonly BrowserLanguageModelPromptMessage[]
        | undefined;
    readonly systemPrompt?: string | undefined;
    readonly signal?: AbortSignal | undefined;
    readonly temperature?: number | undefined;
    readonly topK?: number | undefined;
}

export interface BrowserLanguageModelFactory {
    availability?(): Promise<string>;
    capabilities?(): Promise<{ readonly available?: string | undefined }>;
    create(
        options?: BrowserLanguageModelCreateOptions,
    ): Promise<BrowserLanguageModelSession>;
}

interface ResolvedBrowserLanguageModel {
    readonly factory: BrowserLanguageModelFactory;
    readonly legacy: boolean;
}

function resolveBrowserLanguageModel(
    override?: BrowserLanguageModelFactory,
): ResolvedBrowserLanguageModel | undefined {
    if (override) {
        return {
            factory: override,
            legacy:
                typeof override.availability !== "function" &&
                typeof override.capabilities === "function",
        };
    }

    const g = globalThis as unknown as {
        readonly LanguageModel?: BrowserLanguageModelFactory | undefined;
        readonly ai?:
            | {
                  readonly languageModel?:
                      | BrowserLanguageModelFactory
                      | undefined;
              }
            | undefined;
    };

    if (g.LanguageModel && typeof g.LanguageModel.create === "function") {
        return { factory: g.LanguageModel, legacy: false };
    }

    if (
        g.ai?.languageModel &&
        typeof g.ai.languageModel.create === "function"
    ) {
        return { factory: g.ai.languageModel, legacy: true };
    }

    return undefined;
}

function normalizeBrowserAiAvailability(
    raw: string | undefined,
): BrowserAiAvailability {
    if (raw === "available" || raw === "readily") return "available";
    if (raw === "downloadable" || raw === "after-download") {
        return "downloadable";
    }
    if (raw === "downloading") return "downloading";
    return "unavailable";
}

/**
 * Inspect the browser's built-in Prompt API (`LanguageModel`, with fallback to
 * legacy `ai.languageModel`) availability in the current runtime.
 */
export async function getBrowserAiAvailability(
    languageModel?: BrowserLanguageModelFactory,
): Promise<BrowserAiAvailability> {
    const resolved = resolveBrowserLanguageModel(languageModel);
    if (!resolved) return "unavailable";

    try {
        if (typeof resolved.factory.availability === "function") {
            return normalizeBrowserAiAvailability(
                await resolved.factory.availability(),
            );
        }
        if (typeof resolved.factory.capabilities === "function") {
            const caps = await resolved.factory.capabilities();
            return normalizeBrowserAiAvailability(caps?.available);
        }
        return "available";
    } catch {
        return "unavailable";
    }
}

/**
 * Returns `true` when the browser's built-in Prompt API (`LanguageModel`) is
 * usable (`"available"`, `"downloadable"`, or `"downloading"`).
 */
export async function isBrowserAiAvailable(
    languageModel?: BrowserLanguageModelFactory,
): Promise<boolean> {
    return (await getBrowserAiAvailability(languageModel)) !== "unavailable";
}

export interface BrowserAskAiClientOptions {
    /** Static or remote `SearchClient` used to retrieve relevant docs pages in the browser. */
    readonly searchClient?: SearchClient | undefined;
    /** Optional resolver returning raw markdown for a matched page URL. */
    readonly getPageMarkdown?:
        | ((url: string) => Promise<string | undefined> | string | undefined)
        | undefined;
    /** Site title injected into the grounding system prompt. */
    readonly siteTitle?: string | undefined;
    /** Additional instructions appended to the system prompt. */
    readonly systemPrompt?: string | undefined;
    /** Maximum number of documentation pages included in context (default `4`). */
    readonly maxContextPages?: number | undefined;
    /** Maximum total characters of documentation context (default `10000`). */
    readonly maxContextChars?: number | undefined;
    /** Sampling temperature override for `LanguageModel.create`. */
    readonly temperature?: number | undefined;
    /** Top-K override for `LanguageModel.create`. */
    readonly topK?: number | undefined;
    /** Optional `LanguageModel` implementation override (useful for tests). */
    readonly languageModel?: BrowserLanguageModelFactory | undefined;
}

async function* iterateChunks(
    source: ReadableStream<string> | AsyncIterable<string>,
): AsyncGenerator<string> {
    if (
        typeof (source as ReadableStream<string>).getReader === "function" &&
        !(Symbol.asyncIterator in source)
    ) {
        const reader = (source as ReadableStream<string>).getReader();
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (typeof value === "string") yield value;
            }
        } finally {
            reader.releaseLock();
        }
        return;
    }

    for await (const chunk of source as AsyncIterable<string>) {
        if (typeof chunk === "string") yield chunk;
    }
}

/**
 * Create a zero-backend `AskAiClient` powered by the browser's built-in
 * Prompt API (`LanguageModel`) grounded with client-side documentation search.
 */
export function createBrowserAskAiClient(
    options: BrowserAskAiClientOptions = {},
): AskAiClient {
    const maxContextPages = options.maxContextPages ?? 4;
    const maxContextChars = options.maxContextChars ?? 10_000;

    return {
        async ask(request, callOptions) {
            const resolved = resolveBrowserLanguageModel(options.languageModel);
            if (!resolved) {
                throw new Error(
                    "Browser Prompt API (LanguageModel) is not available in this browser.",
                );
            }

            const availability = await getBrowserAiAvailability(
                resolved.factory,
            );
            if (availability === "unavailable") {
                throw new Error(
                    "Browser LanguageModel is unavailable on this device.",
                );
            }

            const latestUserMessage = [...request.messages]
                .reverse()
                .find((message) => message.role === "user");
            const query = latestUserMessage?.content.trim() ?? "";

            const citations: AskAiCitation[] = [];
            const contextBlocks: string[] = [];
            let usedChars = 0;

            if (options.searchClient && query) {
                const hits = await options.searchClient.search({
                    query,
                    limit: maxContextPages * 2,
                    ...(request.locale ? { locale: request.locale } : {}),
                });

                const seen = new Set<string>();
                for (const hit of hits) {
                    const cleanUrl = normalizeUrl(hit.url);
                    if (seen.has(cleanUrl)) continue;
                    seen.add(cleanUrl);

                    citations.push({
                        title: hit.title,
                        url: cleanUrl,
                        ...(hit.breadcrumbs?.at(-1)
                            ? { heading: hit.breadcrumbs.at(-1) }
                            : {}),
                    });

                    let body = options.getPageMarkdown
                        ? await options.getPageMarkdown(cleanUrl)
                        : undefined;
                    if (!body) {
                        body = hit.content;
                    }

                    const remaining = maxContextChars - usedChars;
                    if (remaining > 0 && body) {
                        const excerpt =
                            body.length > remaining
                                ? `${body.slice(0, remaining)}…`
                                : body;
                        contextBlocks.push(
                            `### ${hit.title} (${cleanUrl})\n${excerpt}`,
                        );
                        usedChars += excerpt.length;
                    }

                    if (citations.length >= maxContextPages) break;
                }
            }

            callOptions?.onEvent?.({ type: "citations", citations });

            const siteLabel = options.siteTitle ?? "this documentation";
            const systemParts = [
                `You are a helpful documentation assistant for ${siteLabel}.`,
                "Answer concisely using the documentation excerpts below. Cite page paths when relevant, and say if the answer is not in the provided docs.",
                options.systemPrompt,
                contextBlocks.length > 0
                    ? `Documentation context:\n\n${contextBlocks.join("\n\n---\n\n")}`
                    : undefined,
            ].filter((part): part is string => Boolean(part));
            const systemPrompt = systemParts.join("\n\n");

            const priorMessages = request.messages.slice(0, -1);
            const createOptions: BrowserLanguageModelCreateOptions =
                resolved.legacy
                    ? {
                          systemPrompt,
                          ...(callOptions?.signal
                              ? { signal: callOptions.signal }
                              : {}),
                          ...(options.temperature !== undefined
                              ? { temperature: options.temperature }
                              : {}),
                          ...(options.topK !== undefined
                              ? { topK: options.topK }
                              : {}),
                      }
                    : {
                          initialPrompts: [
                              { role: "system", content: systemPrompt },
                              ...priorMessages.map((m) => ({
                                  role: m.role,
                                  content: m.content,
                              })),
                          ],
                          ...(callOptions?.signal
                              ? { signal: callOptions.signal }
                              : {}),
                          ...(options.temperature !== undefined
                              ? { temperature: options.temperature }
                              : {}),
                          ...(options.topK !== undefined
                              ? { topK: options.topK }
                              : {}),
                      };

            const session = await resolved.factory.create(createOptions);
            let text = "";

            try {
                const promptText =
                    resolved.legacy && priorMessages.length > 0
                        ? [
                              ...priorMessages.map(
                                  (m) =>
                                      `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`,
                              ),
                              `User: ${query}`,
                          ].join("\n\n")
                        : query;

                const stream = session.promptStreaming(
                    promptText,
                    callOptions?.signal
                        ? { signal: callOptions.signal }
                        : undefined,
                );

                for await (const chunk of iterateChunks(stream)) {
                    if (callOptions?.signal?.aborted) break;
                    const delta =
                        resolved.legacy &&
                        text.length > 0 &&
                        chunk.startsWith(text)
                            ? chunk.slice(text.length)
                            : chunk;
                    if (!delta) continue;
                    text += delta;
                    callOptions?.onEvent?.({ type: "text", delta });
                }

                callOptions?.onEvent?.({ type: "done" });
                return { text, citations };
            } finally {
                session.destroy?.();
            }
        },
    };
}
