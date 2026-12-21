"use client";

import type {
    AskAiCitation,
    AskAiClient,
    AskAiMessage,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Button } from "@pureform/react/button";
import { SideSheet } from "@pureform/react/side-sheet";
import { Text } from "@pureform/react/text";
import { Textarea } from "@pureform/react/textarea";
import { Send, Square, Trash2 } from "lucide";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const ASK_AI_SLOTS = {
    body: "pf-docs-ask-ai-body",
    messages: "pf-docs-ask-ai-messages",
    empty: "pf-docs-ask-ai-empty",
    message: "pf-docs-ask-ai-message",
    messageUser: "pf-docs-ask-ai-message-user",
    messageAssistant: "pf-docs-ask-ai-message-assistant",
    messageRole: "pf-docs-ask-ai-message-role",
    messageContent: "pf-docs-ask-ai-message-content",
    citations: "pf-docs-ask-ai-citations",
    citationLink: "pf-docs-ask-ai-citation-link",
    error: "pf-docs-ask-ai-error",
    form: "pf-docs-ask-ai-form",
    formActions: "pf-docs-ask-ai-form-actions",
} as const;

interface ChatEntry {
    readonly id: string;
    readonly role: "user" | "assistant";
    readonly content: string;
    readonly citations?: readonly AskAiCitation[] | undefined;
}

export interface AskAiSheetProps {
    /** Custom AI client override (defaults to `DocsProvider`'s `aiClient`). */
    readonly client?: AskAiClient | undefined;
    /** Controlled open state (defaults to `DocsContext.aiOpen`). */
    readonly open?: boolean | undefined;
    /** Controlled open change handler (defaults to `DocsContext.setAiOpen`). */
    readonly onOpenChange?: ((open: boolean) => void) | undefined;
    /** Sheet headline. Defaults to `"Ask Docs AI"`. */
    readonly title?: string | undefined;
    /** Placeholder for the question input. */
    readonly placeholder?: string | undefined;
    /** Empty-state guidance text. */
    readonly emptyMessage?: string | undefined;
}

/**
 * Streaming "Ask Docs AI" drawer built on Pureform `SideSheet`, `Textarea`, and `Button`.
 */
export function AskAiSheet(props: AskAiSheetProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsAskAi", ASK_AI_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const Link = ctx.adapter.Link;

    const client = props.client ?? ctx.aiClient;
    const isOpen = props.open ?? ctx.aiOpen;
    const setOpen = props.onOpenChange ?? ctx.setAiOpen;

    const [entries, setEntries] = useState<readonly ChatEntry[]>([]);
    const [input, setInput] = useState("");
    const [streaming, setStreaming] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const abortRef = useRef<AbortController | undefined>(undefined);
    const counterRef = useRef(0);

    useEffect(() => {
        return () => {
            abortRef.current?.abort();
        };
    }, []);

    const handleStop = useCallback(() => {
        abortRef.current?.abort();
        abortRef.current = undefined;
        setStreaming(false);
    }, []);

    const handleClear = useCallback(() => {
        handleStop();
        setEntries([]);
        setError(undefined);
    }, [handleStop]);

    const handleSubmit = useCallback(
        async (rawText?: string) => {
            if (!client || streaming) return;
            const question = (rawText ?? input).trim();
            if (!question) return;

            const userId = `msg-${++counterRef.current}`;
            const assistantId = `msg-${++counterRef.current}`;
            const nextHistory: readonly AskAiMessage[] = [
                ...entries.map((entry) => ({
                    role: entry.role,
                    content: entry.content,
                })),
                { role: "user", content: question },
            ];

            setEntries((prev) => [
                ...prev,
                { id: userId, role: "user", content: question },
                { id: assistantId, role: "assistant", content: "" },
            ]);
            setInput("");
            setError(undefined);
            setStreaming(true);

            const controller = new AbortController();
            abortRef.current = controller;

            try {
                const result = await client.ask(
                    {
                        messages: nextHistory,
                        currentUrl: pathname,
                        locale: ctx.locale,
                    },
                    {
                        signal: controller.signal,
                        onEvent(event) {
                            if (event.type === "citations") {
                                setEntries((prev) =>
                                    prev.map((entry) =>
                                        entry.id === assistantId
                                            ? {
                                                  ...entry,
                                                  citations: event.citations,
                                              }
                                            : entry,
                                    ),
                                );
                            } else if (event.type === "text") {
                                setEntries((prev) =>
                                    prev.map((entry) =>
                                        entry.id === assistantId
                                            ? {
                                                  ...entry,
                                                  content:
                                                      entry.content +
                                                      event.delta,
                                              }
                                            : entry,
                                    ),
                                );
                            } else if (event.type === "error") {
                                setError(event.message);
                            }
                        },
                    },
                );

                setEntries((prev) =>
                    prev.map((entry) =>
                        entry.id === assistantId
                            ? {
                                  ...entry,
                                  content: entry.content || result.text,
                                  citations:
                                      entry.citations ?? result.citations,
                              }
                            : entry,
                    ),
                );
            } catch (err) {
                if (!(err instanceof Error && err.name === "AbortError")) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to get a response.",
                    );
                }
            } finally {
                if (abortRef.current === controller) {
                    abortRef.current = undefined;
                }
                setStreaming(false);
            }
        },
        [client, streaming, input, entries, pathname, ctx.locale],
    );

    if (!client) return null;

    return (
        <SideSheet
            side="end"
            open={isOpen}
            onOpenChange={(details) => setOpen(details.open)}
            headline={props.title ?? "Ask Docs AI"}
            closeLabel="Close AI assistant"
            body={
                <div className={slots.body}>
                    <div className={slots.messages} aria-live="polite">
                        {entries.length === 0 ? (
                            <Text
                                as="p"
                                textStyle="bodyMedium"
                                className={slots.empty}
                            >
                                {props.emptyMessage ??
                                    "Ask a question about these docs. Answers are grounded in the indexed documentation pages."}
                            </Text>
                        ) : (
                            entries.map((entry) => (
                                <div
                                    key={entry.id}
                                    className={`${slots.message} ${
                                        entry.role === "user"
                                            ? slots.messageUser
                                            : slots.messageAssistant
                                    }`}
                                >
                                    <div className={slots.messageRole}>
                                        {entry.role === "user"
                                            ? "You"
                                            : "Docs AI"}
                                    </div>
                                    <div className={slots.messageContent}>
                                        {entry.content ||
                                            (streaming &&
                                            entry.role === "assistant"
                                                ? "Thinking..."
                                                : "")}
                                    </div>
                                    {entry.citations &&
                                    entry.citations.length > 0 ? (
                                        <div className={slots.citations}>
                                            {entry.citations.map((citation) => (
                                                <Link
                                                    key={citation.url}
                                                    href={citation.url}
                                                    className={
                                                        slots.citationLink
                                                    }
                                                >
                                                    {citation.title}
                                                </Link>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                            ))
                        )}
                    </div>

                    {error ? (
                        <Text
                            as="p"
                            role="alert"
                            textStyle="bodySmall"
                            className={slots.error}
                        >
                            {error}
                        </Text>
                    ) : null}

                    <form
                        className={slots.form}
                        onSubmit={(event) => {
                            event.preventDefault();
                            const formValue = new FormData(
                                event.currentTarget,
                            ).get("question");
                            const text =
                                typeof formValue === "string" &&
                                formValue.length > 0
                                    ? formValue
                                    : input;
                            void handleSubmit(text);
                        }}
                    >
                        <Textarea
                            name="question"
                            aria-label="Ask a documentation question"
                            rows={2}
                            placeholder={
                                props.placeholder ??
                                "Ask anything about the docs..."
                            }
                            value={input}
                            onValueChange={(details) => setInput(details.value)}
                        />
                        <div className={slots.formActions}>
                            <Button
                                type="button"
                                variant="text"
                                size="small"
                                disabled={entries.length === 0 && !streaming}
                                icon={<LucideIcon icon={Trash2} size={14} />}
                                label="Clear"
                                onClick={handleClear}
                            />
                            {streaming ? (
                                <Button
                                    type="button"
                                    variant="outlined"
                                    size="small"
                                    icon={
                                        <LucideIcon icon={Square} size={14} />
                                    }
                                    label="Stop"
                                    onClick={handleStop}
                                />
                            ) : (
                                <Button
                                    type="submit"
                                    variant="filled"
                                    size="small"
                                    icon={<LucideIcon icon={Send} size={14} />}
                                    label="Ask"
                                />
                            )}
                        </div>
                    </form>
                </div>
            }
        />
    );
}
