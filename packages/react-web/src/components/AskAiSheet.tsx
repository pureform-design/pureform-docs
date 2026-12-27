"use client";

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
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Button } from "@pureform/react-web/button";
import { Dialog } from "@pureform/react-web/dialog";
import { LinearProgress } from "@pureform/react-web/linear-progress";
import { Select } from "@pureform/react-web/select";
import { SideSheet } from "@pureform/react-web/side-sheet";
import { Skeleton } from "@pureform/react-web/skeleton";
import { Text } from "@pureform/react-web/text";
import { TextArea } from "@pureform/react-web/text-area";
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
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";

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
    const [confirmClearOpen, setConfirmClearOpen] = useState(false);
    const [status, setStatus] = useState<SheetClientStatus>({
        state: "ready",
    });
    const [models, setModels] = useState<readonly AskAiModelOption[]>(
        () => client?.models ?? [],
    );
    const [selectedModel, setSelectedModel] = useState<string | undefined>(
        () => client?.getSelectedModel?.() ?? client?.models?.[0]?.id,
    );
    const [preparing, setPreparing] = useState(false);
    const abortRef = useRef<AbortController | undefined>(undefined);
    const prepareAbortRef = useRef<AbortController | undefined>(undefined);
    const counterRef = useRef(0);

    useEffect(() => {
        return () => {
            abortRef.current?.abort();
            prepareAbortRef.current?.abort();
        };
    }, []);

    const refreshStatus = useCallback(
        (activeClient: AskAiClient, isCancelled?: () => boolean) => {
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
        },
        [],
    );

    useEffect(() => {
        if (!client) {
            setModels([]);
            return;
        }
        const initialModels = client.models ?? [];
        setModels(initialModels);
        setSelectedModel(client.getSelectedModel?.() ?? initialModels[0]?.id);
        if (!isOpen || preparing) return;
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

            const currentSelected = client.getSelectedModel?.();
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
                client.selectModel
            ) {
                try {
                    const nextStatus = await client.selectModel(targetId);
                    if (cancelled) return;
                    if (nextStatus) {
                        setStatus(nextStatus);
                        return;
                    }
                } catch {
                    if (cancelled) return;
                }
            }

            refreshStatus(client, () => cancelled);
        };

        if (client.getModels) {
            const resolved = client.getModels();
            if (isPromiseLike(resolved)) {
                void (async () => {
                    try {
                        await applyModels(await resolved);
                    } catch {
                        if (!cancelled) {
                            refreshStatus(client, () => cancelled);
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
    }, [isOpen, client, preparing, refreshStatus]);

    const handleSelectModel = useCallback(
        async (modelId: string) => {
            if (!client || streaming || preparing) return;
            setSelectedModel(modelId);
            setError(undefined);
            if (!client.selectModel) {
                writeSavedAiModel(modelId);
                refreshStatus(client);
                return;
            }
            try {
                const next = await client.selectModel(modelId);
                writeSavedAiModel(modelId);
                if (next) {
                    setStatus(next);
                } else {
                    refreshStatus(client);
                }
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to switch AI model.",
                );
                refreshStatus(client);
            }
        },
        [client, streaming, preparing, refreshStatus],
    );

    const handleCancelPrepare = useCallback(() => {
        prepareAbortRef.current?.abort();
        prepareAbortRef.current = undefined;
        setPreparing(false);
        if (client) refreshStatus(client);
    }, [client, refreshStatus]);

    const handlePrepare = useCallback(async () => {
        if (!client?.prepare || preparing) return;

        const controller = new AbortController();
        prepareAbortRef.current = controller;
        setPreparing(true);
        setError(undefined);
        setStatus({
            state: "downloading",
            detail: "Preparing model...",
        });

        try {
            const finalStatus = await client.prepare({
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
            refreshStatus(client);
        } finally {
            if (prepareAbortRef.current === controller) {
                prepareAbortRef.current = undefined;
            }
            setPreparing(false);
        }
    }, [client, preparing, refreshStatus]);

    const canSubmit =
        status.state === "ready" ||
        (status.state === "needs-download" && !client?.prepare);

    const runtimeBadge = formatRuntimeBadge(client?.metadata);

    const handleStop = useCallback(() => {
        abortRef.current?.abort();
        abortRef.current = undefined;
        setStreaming(false);
    }, []);

    const messagesRef = useRef<HTMLDivElement | null>(null);
    const shouldAutoScrollRef = useRef(true);

    const handleMessagesScroll = useCallback(
        (event: { readonly currentTarget: HTMLDivElement }) => {
            shouldAutoScrollRef.current = isScrolledToBottom(
                event.currentTarget,
            );
        },
        [],
    );

    useEffect(() => {
        const el = messagesRef.current;
        if (!isOpen || !shouldAutoScrollRef.current || !el) return;
        el.scrollTop = el.scrollHeight;
    }, [entries, isOpen]);

    const handleClear = useCallback(() => {
        handleStop();
        setEntries([]);
        setError(undefined);
        shouldAutoScrollRef.current = true;
    }, [handleStop]);

    const handleSubmit = useCallback(
        async (rawText?: string) => {
            if (!client || streaming || !canSubmit) return;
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
        [client, streaming, canSubmit, input, entries, pathname, ctx.locale],
    );

    if (!client) return null;

    const renderStatusCard = (): ReactNode => {
        const metadata = client.metadata;

        if (status.state === "checking") {
            return (
                <div className={slots.statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="bodySmall"
                        className={slots.statusDetail}
                    >
                        Checking AI availability...
                    </Text>
                    <LinearProgress aria-label="Checking AI availability" />
                </div>
            );
        }

        if (status.state === "needs-download") {
            const activeModelOption = models.find(
                (model) => model.id === selectedModel,
            );
            const downloadSize =
                status.downloadSize ??
                activeModelOption?.downloadSize ??
                metadata?.downloadSize;
            const detail =
                status.detail ??
                metadata?.description ??
                "This assistant runs locally in your browser and needs to download its model before first use.";
            return (
                <div className={slots.statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="titleSmall"
                        className={slots.statusTitle}
                    >
                        Model download required
                    </Text>
                    <Text
                        as="p"
                        textStyle="bodySmall"
                        className={slots.statusDetail}
                    >
                        {detail}
                    </Text>
                    {downloadSize ? (
                        <Text
                            as="p"
                            textStyle="bodySmall"
                            className={slots.statusDetail}
                        >
                            Download size: {downloadSize}
                        </Text>
                    ) : null}
                    {client.prepare ? (
                        <div className={slots.statusActions}>
                            <Button
                                type="button"
                                variant="filled"
                                size="small"
                                icon={<LucideIcon icon={Download} size={14} />}
                                label="Download model"
                                onClick={() => void handlePrepare()}
                            />
                        </div>
                    ) : null}
                </div>
            );
        }

        if (status.state === "downloading") {
            const percent =
                typeof status.progress === "number"
                    ? Math.round(
                          Math.min(1, Math.max(0, status.progress)) * 100,
                      )
                    : undefined;
            return (
                <div className={slots.statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="titleSmall"
                        className={slots.statusTitle}
                    >
                        Downloading model
                        {percent !== undefined ? ` (${percent}%)` : "..."}
                    </Text>
                    <div className={slots.progressRow}>
                        <LinearProgress
                            {...(percent !== undefined
                                ? { value: percent }
                                : {})}
                            aria-label="Model download progress"
                        />
                        {status.detail ? (
                            <Text
                                as="p"
                                textStyle="bodySmall"
                                className={slots.statusDetail}
                            >
                                {status.detail}
                            </Text>
                        ) : null}
                    </div>
                    {preparing ? (
                        <div className={slots.statusActions}>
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
                    ) : null}
                </div>
            );
        }

        if (status.state === "unavailable") {
            return (
                <div className={slots.statusCard} role="status">
                    <Text
                        as="p"
                        textStyle="titleSmall"
                        className={slots.statusTitle}
                    >
                        AI assistant unavailable
                    </Text>
                    <Text
                        as="p"
                        textStyle="bodySmall"
                        className={slots.statusDetail}
                    >
                        {status.reason ??
                            "This AI client is not supported in your current browser or environment."}
                    </Text>
                </div>
            );
        }

        return null;
    };

    return (
        <>
            <SideSheet
                side="end"
                open={isOpen}
                onOpenChange={(details) => setOpen(details.open)}
                headline={
                    <span className={slots.headline}>
                        <LucideIcon icon={Sparkles} size={18} />
                        {props.title ?? "Ask Docs AI"}
                    </span>
                }
                closeLabel="Close AI assistant"
                tokens={{ width: "min(560px, 100vw)" }}
                body={
                    <div className={slots.body}>
                        {runtimeBadge || models.length > 1 ? (
                            <div className={slots.headerMeta}>
                                {runtimeBadge ? (
                                    <div className={slots.runtimeBadge}>
                                        {runtimeBadge}
                                    </div>
                                ) : null}
                                {models.length > 1 ? (
                                    <div className={slots.modelSelect}>
                                        <Select.Root
                                            variant="outlined"
                                            positioning={{ strategy: "fixed" }}
                                            items={models.map((model) => ({
                                                value: model.id,
                                                label: model.label,
                                                ...(model.disabled
                                                    ? { disabled: true }
                                                    : {}),
                                            }))}
                                            value={
                                                selectedModel ??
                                                models[0]?.id ??
                                                null
                                            }
                                            disabled={streaming || preparing}
                                            onValueChange={(details) => {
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
                                                        icon={ChevronDown}
                                                        size={18}
                                                    />
                                                </Select.TrailingIcon>
                                            </Select.Container>
                                            <Select.HiddenSelect />
                                            <Select.Positioner>
                                                <Select.Content>
                                                    {models.map((model) => (
                                                        <Select.Item
                                                            key={model.id}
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
                                                                    className={
                                                                        slots.modelOption
                                                                    }
                                                                >
                                                                    <span>
                                                                        {
                                                                            model.label
                                                                        }
                                                                    </span>
                                                                    {model.disabled &&
                                                                    model.disabledReason ? (
                                                                        <span
                                                                            className={
                                                                                slots.modelOptionSubtitle
                                                                            }
                                                                        >
                                                                            {
                                                                                model.disabledReason
                                                                            }
                                                                        </span>
                                                                    ) : null}
                                                                </span>
                                                            </Select.ItemLabel>
                                                        </Select.Item>
                                                    ))}
                                                </Select.Content>
                                            </Select.Positioner>
                                        </Select.Root>
                                    </div>
                                ) : null}
                            </div>
                        ) : null}

                        {renderStatusCard()}

                        <div
                            ref={messagesRef}
                            className={slots.messages}
                            aria-live="polite"
                            onScroll={handleMessagesScroll}
                        >
                            {entries.length === 0 ? (
                                canSubmit ? (
                                    <Text
                                        as="p"
                                        textStyle="bodyMedium"
                                        className={slots.empty}
                                    >
                                        {props.emptyMessage ??
                                            "Ask a question about these docs. Answers are grounded in the indexed documentation pages."}
                                    </Text>
                                ) : null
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
                                            {entry.role === "assistant" &&
                                            entry.content.length > 0 ? (
                                                <MarkdownContent
                                                    content={entry.content}
                                                />
                                            ) : entry.content ? (
                                                entry.content
                                            ) : streaming &&
                                              entry.role === "assistant" ? (
                                                <div
                                                    className={
                                                        slots.thinkingSkeleton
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
                                            ) : null}
                                        </div>
                                        {entry.citations &&
                                        entry.citations.length > 0 ? (
                                            <div className={slots.citations}>
                                                {entry.citations.map(
                                                    (citation) => (
                                                        <Link
                                                            key={citation.url}
                                                            href={citation.url}
                                                            className={
                                                                slots.citationLink
                                                            }
                                                            onClick={() =>
                                                                setOpen(false)
                                                            }
                                                        >
                                                            {citation.title}
                                                        </Link>
                                                    ),
                                                )}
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
                                if (!canSubmit) return;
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
                            <TextArea
                                name="question"
                                variant="outlined"
                                aria-label="Ask a documentation question"
                                rows={2}
                                disabled={!canSubmit}
                                placeholder={
                                    props.placeholder ??
                                    "Ask anything about the docs..."
                                }
                                value={input}
                                onValueChange={(details) =>
                                    setInput(details.value)
                                }
                            />
                            <div className={slots.formActions}>
                                <Button
                                    type="button"
                                    variant="text"
                                    color="error"
                                    size="small"
                                    disabled={
                                        entries.length === 0 && !streaming
                                    }
                                    icon={
                                        <LucideIcon icon={Trash2} size={14} />
                                    }
                                    label="Clear"
                                    onClick={() => setConfirmClearOpen(true)}
                                />
                                {streaming ? (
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
                                ) : (
                                    <Button
                                        type="submit"
                                        variant="filled"
                                        size="small"
                                        disabled={
                                            !canSubmit ||
                                            input.trim().length === 0
                                        }
                                        icon={
                                            <LucideIcon icon={Send} size={14} />
                                        }
                                        label="Ask"
                                    />
                                )}
                            </div>
                        </form>
                    </div>
                }
            />
            <Dialog
                open={confirmClearOpen}
                onOpenChange={(details) => setConfirmClearOpen(details.open)}
                headline="Clear conversation?"
                body="This removes all messages from the current chat session."
                actions={
                    <>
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
                    </>
                }
            />
        </>
    );
}
