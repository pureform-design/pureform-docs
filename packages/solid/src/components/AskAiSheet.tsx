import type {
    AskAiCitation,
    AskAiClient,
    AskAiMessage,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Button } from "@pureform/solid/button";
import { SideSheet } from "@pureform/solid/side-sheet";
import { Text } from "@pureform/solid/text";
import { Textarea } from "@pureform/solid/textarea";
import type { JSX } from "@solidjs/web";
import { Send, Square, Trash2 } from "lucide";
import { createSignal, For, onCleanup, Show } from "solid-js";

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
    readonly client?: AskAiClient | undefined;
    readonly open?: boolean | undefined;
    readonly onOpenChange?: ((open: boolean) => void) | undefined;
    readonly title?: string | undefined;
    readonly placeholder?: string | undefined;
    readonly emptyMessage?: string | undefined;
}

/**
 * Streaming "Ask Docs AI" drawer built on Pureform `SideSheet`, `Textarea`, and `Button`.
 */
export function AskAiSheet(props: AskAiSheetProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsAskAi", ASK_AI_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const client = () => props.client ?? ctx.aiClient();
    const isOpen = () => props.open ?? ctx.aiOpen();
    const setOpen = (next: boolean) => {
        if (props.onOpenChange) {
            props.onOpenChange(next);
        } else {
            ctx.setAiOpen(next);
        }
    };

    const [entries, setEntries] = createSignal<readonly ChatEntry[]>([]);
    const [input, setInput] = createSignal("");
    const [streaming, setStreaming] = createSignal(false);
    const [error, setError] = createSignal<string | undefined>(undefined);
    let abortController: AbortController | undefined;
    let counter = 0;

    onCleanup(() => {
        abortController?.abort();
    });

    const handleStop = () => {
        abortController?.abort();
        abortController = undefined;
        setStreaming(false);
    };

    const handleClear = () => {
        handleStop();
        setEntries([]);
        setError(undefined);
    };

    const handleSubmit = async (rawText?: string) => {
        const activeClient = client();
        if (!activeClient || streaming()) return;
        const question = (rawText ?? input()).trim();
        if (!question) return;

        const userId = `msg-${++counter}`;
        const assistantId = `msg-${++counter}`;
        const nextHistory: readonly AskAiMessage[] = [
            ...entries().map((entry) => ({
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
        abortController = controller;

        try {
            const result = await activeClient.ask(
                {
                    messages: nextHistory,
                    currentUrl: pathname(),
                    locale: ctx.locale(),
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
                                                  entry.content + event.delta,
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
                              citations: entry.citations ?? result.citations,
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
            if (abortController === controller) {
                abortController = undefined;
            }
            setStreaming(false);
        }
    };

    return (
        <Show when={client()}>
            <SideSheet
                side="end"
                open={isOpen()}
                onOpenChange={(details) => setOpen(details.open)}
                headline={props.title ?? "Ask Docs AI"}
                closeLabel="Close AI assistant"
                body={
                    <div class={slots().body}>
                        <div class={slots().messages} aria-live="polite">
                            <Show
                                when={entries().length > 0}
                                fallback={
                                    <Text
                                        as="p"
                                        textStyle="bodyMedium"
                                        class={slots().empty}
                                    >
                                        {props.emptyMessage ??
                                            "Ask a question about these docs. Answers are grounded in the indexed documentation pages."}
                                    </Text>
                                }
                            >
                                <For each={entries()}>
                                    {(entry) => (
                                        <div
                                            class={`${slots().message} ${
                                                entry.role === "user"
                                                    ? slots().messageUser
                                                    : slots().messageAssistant
                                            }`}
                                        >
                                            <div class={slots().messageRole}>
                                                {entry.role === "user"
                                                    ? "You"
                                                    : "Docs AI"}
                                            </div>
                                            <div class={slots().messageContent}>
                                                {entry.content ||
                                                    (streaming() &&
                                                    entry.role === "assistant"
                                                        ? "Thinking..."
                                                        : "")}
                                            </div>
                                            <Show
                                                when={
                                                    entry.citations &&
                                                    entry.citations.length > 0
                                                }
                                            >
                                                <div class={slots().citations}>
                                                    <For
                                                        each={
                                                            entry.citations ??
                                                            []
                                                        }
                                                    >
                                                        {(citation) => (
                                                            <Link
                                                                href={
                                                                    citation.url
                                                                }
                                                                class={
                                                                    slots()
                                                                        .citationLink
                                                                }
                                                            >
                                                                {citation.title}
                                                            </Link>
                                                        )}
                                                    </For>
                                                </div>
                                            </Show>
                                        </div>
                                    )}
                                </For>
                            </Show>
                        </div>

                        <Show when={error()}>
                            {(message) => (
                                <Text
                                    as="p"
                                    role="alert"
                                    textStyle="bodySmall"
                                    class={slots().error}
                                >
                                    {message()}
                                </Text>
                            )}
                        </Show>

                        <form
                            class={slots().form}
                            onSubmit={(event) => {
                                event.preventDefault();
                                const formValue = new FormData(
                                    event.currentTarget,
                                ).get("question");
                                const text =
                                    typeof formValue === "string" &&
                                    formValue.length > 0
                                        ? formValue
                                        : input();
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
                                value={input()}
                                onValueChange={(details) =>
                                    setInput(details.value)
                                }
                            />
                            <div class={slots().formActions}>
                                <Button
                                    type="button"
                                    variant="text"
                                    size="small"
                                    disabled={
                                        entries().length === 0 && !streaming()
                                    }
                                    icon={
                                        <LucideIcon icon={Trash2} size={14} />
                                    }
                                    label="Clear"
                                    onClick={handleClear}
                                />
                                <Show
                                    when={streaming()}
                                    fallback={
                                        <Button
                                            type="submit"
                                            variant="filled"
                                            size="small"
                                            icon={
                                                <LucideIcon
                                                    icon={Send}
                                                    size={14}
                                                />
                                            }
                                            label="Ask"
                                        />
                                    }
                                >
                                    <Button
                                        type="button"
                                        variant="outlined"
                                        size="small"
                                        icon={
                                            <LucideIcon
                                                icon={Square}
                                                size={14}
                                            />
                                        }
                                        label="Stop"
                                        onClick={handleStop}
                                    />
                                </Show>
                            </div>
                        </form>
                    </div>
                }
            />
        </Show>
    );
}
