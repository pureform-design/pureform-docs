import { normalizeUrl } from "./nav.js";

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
