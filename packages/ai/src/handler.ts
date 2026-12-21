import {
    formatAskAiSseEvent,
    type AskAiMessage,
    type DocsSource,
    type SearchEngine,
} from "@pureform-docs/core";
import { streamText, type LanguageModel } from "ai";

import {
    buildDocsSystemPrompt,
    createLazyDocsSearchIndex,
    retrieveDocsContext,
} from "./rag.js";

export interface DocsAiHandlerOptions<TModule = unknown> {
    readonly source: DocsSource<TModule>;
    /** Vercel AI SDK `LanguageModel` (e.g. `openai("gpt-4o-mini")`, `anthropic("claude-sonnet-4-5")`, or any compatible provider). */
    readonly model: LanguageModel;
    /** Optional pre-indexed `SearchEngine` (defaults to a lazily indexed built-in engine). */
    readonly searchEngine?: SearchEngine | undefined;
    /** Optional custom system prompt prepended ahead of `<docs_context>`. */
    readonly systemPrompt?: string | undefined;
    /** Maximum number of documentation pages retrieved per turn (defaults to `5`). */
    readonly maxPages?: number | undefined;
    /** Maximum total characters of documentation excerpts injected into the prompt (defaults to `12000`). */
    readonly maxContextChars?: number | undefined;
    /** Maximum conversation messages accepted in a request (defaults to `20`). */
    readonly maxMessages?: number | undefined;
    /** Maximum character length per user/assistant message (defaults to `4000`). */
    readonly maxMessageChars?: number | undefined;
    /** Optional maximum output tokens passed to `streamText`. */
    readonly maxOutputTokens?: number | undefined;
    /** Optional sampling temperature passed to `streamText`. */
    readonly temperature?: number | undefined;
}

const DEFAULT_MAX_MESSAGES = 20;
const DEFAULT_MAX_MESSAGE_CHARS = 4_000;

interface ParsedAiRequestBody {
    readonly messages: readonly Pick<AskAiMessage, "role" | "content">[];
    readonly locale?: string | undefined;
    readonly version?: string | undefined;
    readonly currentUrl?: string | undefined;
}

function jsonError(status: number, error: string): Response {
    return new Response(JSON.stringify({ error }), {
        status,
        headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function validateRequestBody(
    raw: unknown,
    maxMessages: number,
    maxMessageChars: number,
):
    | { readonly ok: true; readonly data: ParsedAiRequestBody }
    | { readonly ok: false; readonly error: string } {
    if (!raw || typeof raw !== "object") {
        return { ok: false, error: "Request body must be a JSON object." };
    }

    const record = raw as Record<string, unknown>;
    if (!Array.isArray(record.messages) || record.messages.length === 0) {
        return {
            ok: false,
            error: "Request must include a non-empty messages array.",
        };
    }

    if (record.messages.length > maxMessages) {
        return {
            ok: false,
            error: `Too many messages (max ${maxMessages}).`,
        };
    }

    const messages: Pick<AskAiMessage, "role" | "content">[] = [];
    for (const entry of record.messages) {
        if (!entry || typeof entry !== "object") {
            return { ok: false, error: "Each message must be an object." };
        }
        const msg = entry as Record<string, unknown>;
        if (msg.role !== "user" && msg.role !== "assistant") {
            return {
                ok: false,
                error: "Message role must be 'user' or 'assistant'.",
            };
        }
        if (typeof msg.content !== "string") {
            return { ok: false, error: "Message content must be a string." };
        }
        const trimmed = msg.content.trim();
        if (!trimmed) {
            return { ok: false, error: "Message content cannot be empty." };
        }
        if (trimmed.length > maxMessageChars) {
            return {
                ok: false,
                error: `Message exceeds maximum length of ${maxMessageChars} characters.`,
            };
        }
        messages.push({ role: msg.role, content: trimmed });
    }

    const last = messages[messages.length - 1];
    if (!last || last.role !== "user") {
        return {
            ok: false,
            error: "The final message must have role 'user'.",
        };
    }

    return {
        ok: true,
        data: {
            messages,
            locale:
                typeof record.locale === "string" && record.locale.trim()
                    ? record.locale.trim()
                    : undefined,
            version:
                typeof record.version === "string" && record.version.trim()
                    ? record.version.trim()
                    : undefined,
            currentUrl:
                typeof record.currentUrl === "string" &&
                record.currentUrl.trim()
                    ? record.currentUrl.trim()
                    : undefined,
        },
    };
}

/**
 * Create a standard Web `Request -> Response` streaming AI handler powered by Vercel AI SDK `streamText`
 * and grounded in `DocsSource` + `SearchEngine`.
 */
export function createDocsAiHandler<TModule = unknown>(
    options: DocsAiHandlerOptions<TModule>,
): (request: Request) => Promise<Response> {
    const maxMessages = options.maxMessages ?? DEFAULT_MAX_MESSAGES;
    const maxMessageChars =
        options.maxMessageChars ?? DEFAULT_MAX_MESSAGE_CHARS;
    const getEngine = createLazyDocsSearchIndex(
        options.source,
        options.searchEngine,
    );

    return async (request: Request): Promise<Response> => {
        if (request.method !== "POST") {
            return jsonError(405, "Method Not Allowed. Use POST.");
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return jsonError(400, "Invalid JSON request body.");
        }

        const validated = validateRequestBody(
            body,
            maxMessages,
            maxMessageChars,
        );
        if (!validated.ok) {
            return jsonError(400, validated.error);
        }

        const { messages, locale, version, currentUrl } = validated.data;
        const latestQuestion = messages[messages.length - 1]?.content ?? "";

        const engine = await getEngine();
        const context = await retrieveDocsContext(
            options.source,
            latestQuestion,
            {
                searchEngine: engine,
                locale,
                version,
                currentUrl,
                maxPages: options.maxPages,
                maxContextChars: options.maxContextChars,
            },
        );

        const system = buildDocsSystemPrompt(
            context.formattedContext,
            options.systemPrompt,
        );

        const encoder = new TextEncoder();

        const stream = new ReadableStream<Uint8Array>({
            async start(controller) {
                const enqueue = (chunk: string) => {
                    controller.enqueue(encoder.encode(chunk));
                };

                try {
                    enqueue(
                        formatAskAiSseEvent({
                            type: "citations",
                            citations: context.citations,
                        }),
                    );

                    const result = streamText({
                        model: options.model,
                        system,
                        messages: messages.map((m) => ({
                            role: m.role,
                            content: m.content,
                        })),
                        abortSignal: request.signal,
                        ...(options.maxOutputTokens !== undefined
                            ? { maxOutputTokens: options.maxOutputTokens }
                            : {}),
                        ...(options.temperature !== undefined
                            ? { temperature: options.temperature }
                            : {}),
                    });

                    for await (const delta of result.textStream) {
                        if (request.signal.aborted) break;
                        if (delta) {
                            enqueue(
                                formatAskAiSseEvent({
                                    type: "text",
                                    delta,
                                }),
                            );
                        }
                    }

                    enqueue(formatAskAiSseEvent({ type: "done" }));
                } catch (err) {
                    if (!request.signal.aborted) {
                        const message =
                            err instanceof Error
                                ? err.message
                                : "Failed to generate AI response.";
                        enqueue(
                            formatAskAiSseEvent({
                                type: "error",
                                message,
                            }),
                        );
                    }
                } finally {
                    controller.close();
                }
            },
        });

        return new Response(stream, {
            status: 200,
            headers: {
                "content-type": "text/event-stream; charset=utf-8",
                "cache-control": "no-cache, no-transform",
                connection: "keep-alive",
            },
        });
    };
}
