import {
    clearSavedAiModel,
    readSavedAiModel,
    writeSavedAiModel,
    type AskAiCitation,
    type AskAiClient,
    type AskAiClientMetadata,
    type AskAiClientStatus,
    type AskAiMessage,
    type AskAiModelOption,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Button } from "@pureform/solid-web/button";
import { Dialog } from "@pureform/solid-web/dialog";
import { IconButton } from "@pureform/solid-web/icon-button";
import { LinearProgress } from "@pureform/solid-web/linear-progress";
import { Select } from "@pureform/solid-web/select";
import { SideSheet } from "@pureform/solid-web/side-sheet";
import { Skeleton } from "@pureform/solid-web/skeleton";
import { Text } from "@pureform/solid-web/text";
import { TextArea } from "@pureform/solid-web/text-area";
import type { JSX } from "@solidjs/web";
import {
    ChevronDown,
    Download,
    Send,
    Sparkles,
    Square,
    Trash2,
    X,
} from "lucide";
import {
    createEffect,
    createSignal,
    For,
    onCleanup,
    Show,
    untrack,
} from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { MarkdownContent } from "./MarkdownContent.js";

const ASK_AI_SLOTS = {
    headline: "pf-docs-ask-ai-headline",
    body: "pf-docs-ask-ai-body",
    headerMeta: "pf-docs-ask-ai-header-meta",
    runtimeBadge: "pf-docs-ask-ai-runtime-badge",
    modelSelect: "pf-docs-ask-ai-model-select",
    modelOption: "pf-docs-ask-ai-model-option",
    modelOptionSubtitle: "pf-docs-ask-ai-model-option-subtitle",
    statusCard: "pf-docs-ask-ai-status-card",
    statusTitle: "pf-docs-ask-ai-status-title",
    statusDetail: "pf-docs-ask-ai-status-detail",
    statusActions: "pf-docs-ask-ai-status-actions",
    progressRow: "pf-docs-ask-ai-progress-row",
    messages: "pf-docs-ask-ai-messages",
    empty: "pf-docs-ask-ai-empty",
    message: "pf-docs-ask-ai-message",
    messageUser: "pf-docs-ask-ai-message-user",
    messageAssistant: "pf-docs-ask-ai-message-assistant",
    messageRole: "pf-docs-ask-ai-message-role",
    messageContent: "pf-docs-ask-ai-message-content",
    thinkingSkeleton: "pf-docs-ask-ai-thinking-skeleton",
    citations: "pf-docs-ask-ai-citations",
    citationLink: "pf-docs-ask-ai-citation-link",
    error: "pf-docs-ask-ai-error",
    form: "pf-docs-ask-ai-form",
    formActions: "pf-docs-ask-ai-form-actions",
} as const;

type SheetClientStatus = AskAiClientStatus | { readonly state: "checking" };

function formatRuntimeBadge(
    metadata: AskAiClientMetadata | undefined,
): string | undefined {
    if (!metadata) return undefined;
    if (metadata.runtime === "browser") {
        return `On-device · ${metadata.label ?? "Browser AI"}`;
    }
    if (metadata.runtime === "client") {
        return `On-device · ${metadata.label ?? "Local model"}`;
    }
    return metadata.label;
}

function isPromiseLike<T>(value: T | Promise<T>): value is Promise<T> {
    return (
        typeof value === "object" &&
        value !== null &&
        "then" in value &&
        typeof (value as { readonly then?: unknown }).then === "function"
    );
}

const AUTO_SCROLL_THRESHOLD_PX = 4;

function isScrolledToBottom(el: HTMLElement): boolean {
    return (
        el.scrollHeight - el.scrollTop - el.clientHeight <=
        AUTO_SCROLL_THRESHOLD_PX
    );
}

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
    const [status, setStatus] = createSignal<SheetClientStatus>({
        state: "ready",
    });
    const [models, setModels] = createSignal<readonly AskAiModelOption[]>([]);
    const [selectedModel, setSelectedModel] = createSignal<string | undefined>(
        undefined,
    );
    const [preparing, setPreparing] = createSignal(false);
    const [confirmClearOpen, setConfirmClearOpen] = createSignal(false);
    let abortController: AbortController | undefined;
    let prepareController: AbortController | undefined;
    let counter = 0;

    onCleanup(() => {
        abortController?.abort();
        prepareController?.abort();
    });

    const refreshStatus = (
        activeClient: AskAiClient,
        isCancelled?: () => boolean,
    ) => {
        if (!activeClient.getStatus) {
            setStatus({ state: "ready" });
            return;
        }
        try {
            const result = activeClient.getStatus();
            if (!isPromiseLike(result)) {
                if (!isCancelled?.()) setStatus(result);
                return;
            }
            setStatus({ state: "checking" });
            void result
                .then((resolved) => {
                    if (!isCancelled?.()) setStatus(resolved);
                })
                .catch((err) => {
                    if (!isCancelled?.()) {
                        setStatus({
                            state: "unavailable",
                            reason:
                                err instanceof Error
                                    ? err.message
                                    : "Unable to check AI availability.",
                        });
                    }
                });
        } catch (err) {
            if (!isCancelled?.()) {
                setStatus({
                    state: "unavailable",
                    reason:
                        err instanceof Error
                            ? err.message
                            : "Unable to check AI availability.",
                });
            }
        }
    };

    createEffect(
        () => ({ open: isOpen(), activeClient: client() }),
        ({ open, activeClient }) => {
            if (!activeClient) {
                setModels([]);
                return;
            }
            const initialModels = activeClient.models ?? [];
            setModels(initialModels);
            setSelectedModel(
                activeClient.getSelectedModel?.() ?? initialModels[0]?.id,
            );
            if (!open || untrack(preparing)) return;
            let cancelled = false;
            const applyModels = async (next: readonly AskAiModelOption[]) => {
                if (cancelled) return;
                setModels(next);
                const saved = readSavedAiModel();
                const savedAvailable =
                    saved !== undefined &&
                    next.some((m) => m.id === saved && !m.disabled);
                if (saved !== undefined && !savedAvailable) {
                    clearSavedAiModel();
                }

                const currentSelected = activeClient.getSelectedModel?.();
                const currentAvailable =
                    currentSelected !== undefined &&
                    next.some((m) => m.id === currentSelected && !m.disabled);
                const targetId = savedAvailable
                    ? saved
                    : currentAvailable
                      ? currentSelected
                      : (next.find((m) => !m.disabled)?.id ??
                        currentSelected ??
                        next[0]?.id);

                setSelectedModel(targetId);

                if (
                    targetId &&
                    targetId !== currentSelected &&
                    activeClient.selectModel
                ) {
                    try {
                        const nextStatus =
                            await activeClient.selectModel(targetId);
                        if (cancelled) return;
                        if (nextStatus) {
                            setStatus(nextStatus);
                            return;
                        }
                    } catch {
                        if (cancelled) return;
                    }
                }

                refreshStatus(activeClient, () => cancelled);
            };

            if (activeClient.getModels) {
                const resolved = activeClient.getModels();
                if (isPromiseLike(resolved)) {
                    void (async () => {
                        try {
                            await applyModels(await resolved);
                        } catch {
                            if (!cancelled) {
                                refreshStatus(activeClient, () => cancelled);
                            }
                        }
                    })();
                } else {
                    void applyModels(resolved);
                }
            } else {
                void applyModels(initialModels);
            }
            return () => {
                cancelled = true;
            };
        },
    );

    const handleSelectModel = async (modelId: string) => {
        const activeClient = client();
        if (!activeClient || streaming() || preparing()) return;
        setSelectedModel(modelId);
        setError(undefined);
        if (!activeClient.selectModel) {
            writeSavedAiModel(modelId);
            refreshStatus(activeClient);
            return;
        }
        try {
            const next = await activeClient.selectModel(modelId);
            writeSavedAiModel(modelId);
            if (next) {
                setStatus(next);
            } else {
                refreshStatus(activeClient);
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to switch AI model.",
            );
            refreshStatus(activeClient);
        }
    };

    const handleCancelPrepare = () => {
        prepareController?.abort();
        prepareController = undefined;
        setPreparing(false);
        const activeClient = client();
        if (activeClient) refreshStatus(activeClient);
    };

    const handlePrepare = async () => {
        const activeClient = client();
        if (!activeClient?.prepare || preparing()) return;

        const controller = new AbortController();
        prepareController = controller;
        setPreparing(true);
        setError(undefined);
        setStatus({
            state: "downloading",
            detail: "Preparing model...",
        });

        try {
            const finalStatus = await activeClient.prepare({
                signal: controller.signal,
                onProgress(nextStatus) {
                    if (!controller.signal.aborted) {
                        setStatus(nextStatus);
                    }
                },
            });
            if (!controller.signal.aborted) {
                setStatus(finalStatus);
            }
        } catch (err) {
            if (!(err instanceof Error && err.name === "AbortError")) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to download the model.",
                );
            }
            refreshStatus(activeClient);
        } finally {
            if (prepareController === controller) {
                prepareController = undefined;
            }
            setPreparing(false);
        }
    };

    const canSubmit = () => {
        const current = status();
        if (current.state === "ready") return true;
        if (current.state === "needs-download" && !client()?.prepare) {
            return true;
        }
        return false;
    };

    const runtimeBadge = () => formatRuntimeBadge(client()?.metadata);

    const handleStop = () => {
        abortController?.abort();
        abortController = undefined;
        setStreaming(false);
    };

    let messagesEl: HTMLDivElement | undefined;
    let shouldAutoScroll = true;

    const handleMessagesScroll = (
        event: Event & { currentTarget: HTMLDivElement },
    ) => {
        shouldAutoScroll = isScrolledToBottom(event.currentTarget);
    };

    createEffect(
        () => ({ open: isOpen(), list: entries() }),
        ({ open }) => {
            if (!open || !shouldAutoScroll || !messagesEl) return;
            messagesEl.scrollTop = messagesEl.scrollHeight;
        },
    );

    const handleClear = () => {
        handleStop();
        setEntries([]);
        setError(undefined);
        shouldAutoScroll = true;
    };

    const handleSubmit = async (rawText?: string) => {
        const activeClient = client();
        if (!activeClient || streaming() || !canSubmit()) return;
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

    const renderStatusCard = () => {
        const current = status();
        const metadata = client()?.metadata;

        if (current.state === "checking") {
            return (
                <div class={slots().statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="bodySmall"
                        class={slots().statusDetail}
                    >
                        Checking AI availability...
                    </Text>
                    <LinearProgress aria-label="Checking AI availability" />
                </div>
            );
        }

        if (current.state === "needs-download") {
            const activeModelOption = models().find(
                (model) => model.id === selectedModel(),
            );
            const downloadSize =
                current.downloadSize ??
                activeModelOption?.downloadSize ??
                metadata?.downloadSize;
            const detail =
                current.detail ??
                metadata?.description ??
                "This assistant runs locally in your browser and needs to download its model before first use.";
            return (
                <div class={slots().statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="titleSmall"
                        class={slots().statusTitle}
                    >
                        Model download required
                    </Text>
                    <Text
                        as="p"
                        textStyle="bodySmall"
                        class={slots().statusDetail}
                    >
                        {detail}
                    </Text>
                    <Show when={downloadSize}>
                        {(size) => (
                            <Text
                                as="p"
                                textStyle="bodySmall"
                                class={slots().statusDetail}
                            >
                                Download size: {size()}
                            </Text>
                        )}
                    </Show>
                    <Show when={typeof client()?.prepare === "function"}>
                        <div class={slots().statusActions}>
                            <Button
                                type="button"
                                variant="filled"
                                size="small"
                                icon={<LucideIcon icon={Download} size={14} />}
                                label="Download model"
                                onClick={() => void handlePrepare()}
                            />
                        </div>
                    </Show>
                </div>
            );
        }

        if (current.state === "downloading") {
            const percent =
                typeof current.progress === "number"
                    ? Math.round(
                          Math.min(1, Math.max(0, current.progress)) * 100,
                      )
                    : undefined;
            return (
                <div class={slots().statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="titleSmall"
                        class={slots().statusTitle}
                    >
                        Downloading model
                        {percent !== undefined ? ` (${percent}%)` : "..."}
                    </Text>
                    <div class={slots().progressRow}>
                        <LinearProgress
                            {...(percent !== undefined
                                ? { value: percent }
                                : {})}
                            aria-label="Model download progress"
                        />
                        <Show when={current.detail}>
                            {(detail) => (
                                <Text
                                    as="p"
                                    textStyle="bodySmall"
                                    class={slots().statusDetail}
                                >
                                    {detail()}
                                </Text>
                            )}
                        </Show>
                    </div>
                    <Show when={preparing()}>
                        <div class={slots().statusActions}>
                            <Button
                                type="button"
                                variant="outlined"
                                color="error"
                                size="small"
                                icon={<LucideIcon icon={X} size={14} />}
                                label="Cancel"
                                onClick={handleCancelPrepare}
                            />
                        </div>
                    </Show>
                </div>
            );
        }

        if (current.state === "unavailable") {
            return (
                <div class={slots().statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="titleSmall"
                        class={slots().statusTitle}
                    >
                        AI assistant unavailable
                    </Text>
                    <Text
                        as="p"
                        textStyle="bodySmall"
                        class={slots().statusDetail}
                    >
                        {current.reason ??
                            "This AI client is not supported in your current browser or environment."}
                    </Text>
                </div>
            );
        }

        return null;
    };

    return (
        <Show when={client()}>
            <SideSheet.Root
                side="end"
                open={isOpen()}
                onOpenChange={(details) => setOpen(details.open)}
                tokens={{ width: "min(560px, 100vw)" }}
            >
                <SideSheet.Backdrop />
                <SideSheet.Positioner>
                    <SideSheet.Content>
                        <SideSheet.Header>
                            <SideSheet.Headline>
                                <span class={slots().headline}>
                                    <LucideIcon icon={Sparkles} size={18} />
                                    {props.title ?? "Ask Docs AI"}
                                </span>
                            </SideSheet.Headline>
                            <SideSheet.CloseTrigger
                                as={IconButton}
                                aria-label="Close AI assistant"
                                icon={<LucideIcon icon={X} size={20} />}
                            />
                        </SideSheet.Header>
                        <SideSheet.Body>
                            <div class={slots().body}>
                                <Show
                                    when={runtimeBadge() || models().length > 1}
                                >
                                    <div class={slots().headerMeta}>
                                        <Show when={runtimeBadge()}>
                                            {(badge) => (
                                                <div
                                                    class={slots().runtimeBadge}
                                                >
                                                    {badge()}
                                                </div>
                                            )}
                                        </Show>
                                        <Show when={models().length > 1}>
                                            <div class={slots().modelSelect}>
                                                <Select.Root
                                                    variant="outlined"
                                                    positioning={{
                                                        strategy: "fixed",
                                                    }}
                                                    items={models().map(
                                                        (model) => ({
                                                            value: model.id,
                                                            label: model.label,
                                                            ...(model.disabled
                                                                ? {
                                                                      disabled: true,
                                                                  }
                                                                : {}),
                                                        }),
                                                    )}
                                                    value={
                                                        selectedModel() ??
                                                        models()[0]?.id ??
                                                        null
                                                    }
                                                    disabled={
                                                        streaming() ||
                                                        preparing()
                                                    }
                                                    onValueChange={(
                                                        details,
                                                    ) => {
                                                        if (details.value) {
                                                            void handleSelectModel(
                                                                details.value,
                                                            );
                                                        }
                                                    }}
                                                >
                                                    <Select.Container>
                                                        <Select.Input />
                                                        <Select.Label>
                                                            Model
                                                        </Select.Label>
                                                        <Select.TrailingIcon>
                                                            <LucideIcon
                                                                icon={
                                                                    ChevronDown
                                                                }
                                                                size={18}
                                                            />
                                                        </Select.TrailingIcon>
                                                    </Select.Container>
                                                    <Select.HiddenSelect />
                                                    <Select.Positioner>
                                                        <Select.Content>
                                                            <For
                                                                each={models()}
                                                            >
                                                                {(model) => (
                                                                    <Select.Item
                                                                        item={{
                                                                            value: model.id,
                                                                            label: model.label,
                                                                            ...(model.disabled
                                                                                ? {
                                                                                      disabled: true,
                                                                                  }
                                                                                : {}),
                                                                        }}
                                                                    >
                                                                        <Select.ItemLabel>
                                                                            <span
                                                                                class={
                                                                                    slots()
                                                                                        .modelOption
                                                                                }
                                                                            >
                                                                                <span>
                                                                                    {
                                                                                        model.label
                                                                                    }
                                                                                </span>
                                                                                <Show
                                                                                    when={
                                                                                        model.disabled &&
                                                                                        model.disabledReason
                                                                                    }
                                                                                >
                                                                                    {(
                                                                                        reason,
                                                                                    ) => (
                                                                                        <span
                                                                                            class={
                                                                                                slots()
                                                                                                    .modelOptionSubtitle
                                                                                            }
                                                                                        >
                                                                                            {reason()}
                                                                                        </span>
                                                                                    )}
                                                                                </Show>
                                                                            </span>
                                                                        </Select.ItemLabel>
                                                                    </Select.Item>
                                                                )}
                                                            </For>
                                                        </Select.Content>
                                                    </Select.Positioner>
                                                </Select.Root>
                                            </div>
                                        </Show>
                                    </div>
                                </Show>

                                {renderStatusCard()}

                                <div
                                    ref={(el) => {
                                        messagesEl = el;
                                        if (shouldAutoScroll) {
                                            el.scrollTop = el.scrollHeight;
                                        }
                                    }}
                                    class={slots().messages}
                                    aria-live="polite"
                                    onScroll={handleMessagesScroll}
                                >
                                    <Show
                                        when={entries().length > 0}
                                        fallback={
                                            <Show when={canSubmit()}>
                                                <Text
                                                    as="p"
                                                    textStyle="bodyMedium"
                                                    class={slots().empty}
                                                >
                                                    {props.emptyMessage ??
                                                        "Ask a question about these docs. Answers are grounded in the indexed documentation pages."}
                                                </Text>
                                            </Show>
                                        }
                                    >
                                        <For each={entries()}>
                                            {(entry) => (
                                                <div
                                                    class={`${slots().message} ${
                                                        entry.role === "user"
                                                            ? slots()
                                                                  .messageUser
                                                            : slots()
                                                                  .messageAssistant
                                                    }`}
                                                >
                                                    <div
                                                        class={
                                                            slots().messageRole
                                                        }
                                                    >
                                                        {entry.role === "user"
                                                            ? "You"
                                                            : "Docs AI"}
                                                    </div>
                                                    <div
                                                        class={
                                                            slots()
                                                                .messageContent
                                                        }
                                                    >
                                                        <Show
                                                            when={
                                                                entry.role ===
                                                                    "assistant" &&
                                                                entry.content
                                                                    .length > 0
                                                            }
                                                            fallback={
                                                                entry.content ? (
                                                                    entry.content
                                                                ) : (
                                                                    <Show
                                                                        when={
                                                                            streaming() &&
                                                                            entry.role ===
                                                                                "assistant"
                                                                        }
                                                                    >
                                                                        <div
                                                                            class={
                                                                                slots()
                                                                                    .thinkingSkeleton
                                                                            }
                                                                        >
                                                                            <Skeleton
                                                                                shape="text"
                                                                                animation="shimmer"
                                                                                label="Generating answer"
                                                                                tokens={{
                                                                                    width: "100%",
                                                                                }}
                                                                            />
                                                                            <Skeleton
                                                                                shape="text"
                                                                                animation="shimmer"
                                                                                tokens={{
                                                                                    width: "85%",
                                                                                }}
                                                                            />
                                                                            <Skeleton
                                                                                shape="text"
                                                                                animation="shimmer"
                                                                                tokens={{
                                                                                    width: "60%",
                                                                                }}
                                                                            />
                                                                        </div>
                                                                    </Show>
                                                                )
                                                            }
                                                        >
                                                            <MarkdownContent
                                                                content={
                                                                    entry.content
                                                                }
                                                            />
                                                        </Show>
                                                    </div>
                                                    <Show
                                                        when={
                                                            entry.citations &&
                                                            entry.citations
                                                                .length > 0
                                                        }
                                                    >
                                                        <div
                                                            class={
                                                                slots()
                                                                    .citations
                                                            }
                                                        >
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
                                                                        onClick={() =>
                                                                            setOpen(
                                                                                false,
                                                                            )
                                                                        }
                                                                    >
                                                                        {
                                                                            citation.title
                                                                        }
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
                                        if (!canSubmit()) return;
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
                                    <TextArea
                                        name="question"
                                        variant="outlined"
                                        aria-label="Ask a documentation question"
                                        rows={2}
                                        disabled={!canSubmit()}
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
                                            color="error"
                                            size="small"
                                            disabled={
                                                entries().length === 0 &&
                                                !streaming()
                                            }
                                            icon={
                                                <LucideIcon
                                                    icon={Trash2}
                                                    size={14}
                                                />
                                            }
                                            label="Clear"
                                            onClick={() =>
                                                setConfirmClearOpen(true)
                                            }
                                        />
                                        <Show
                                            when={streaming()}
                                            fallback={
                                                <Button
                                                    type="submit"
                                                    variant="filled"
                                                    size="small"
                                                    disabled={
                                                        !canSubmit() ||
                                                        input().trim()
                                                            .length === 0
                                                    }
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
                                                color="error"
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
                        </SideSheet.Body>
                    </SideSheet.Content>
                </SideSheet.Positioner>
            </SideSheet.Root>
            <Dialog.Root
                open={confirmClearOpen()}
                onOpenChange={(details) => setConfirmClearOpen(details.open)}
            >
                <Dialog.Backdrop />
                <Dialog.Positioner>
                    <Dialog.Content>
                        <Dialog.Headline>Clear conversation?</Dialog.Headline>
                        <Dialog.Body>
                            This removes all messages from the current chat
                            session.
                        </Dialog.Body>
                        <Dialog.Actions>
                            <Button
                                type="button"
                                variant="text"
                                label="Cancel"
                                onClick={() => setConfirmClearOpen(false)}
                            />
                            <Button
                                type="button"
                                variant="filled"
                                color="error"
                                label="Clear"
                                onClick={() => {
                                    handleClear();
                                    setConfirmClearOpen(false);
                                }}
                            />
                        </Dialog.Actions>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Dialog.Root>
        </Show>
    );
}
