import {
    readSyncedTab,
    subscribeSyncedTab,
    writeSyncedTab,
} from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import {
    createEffect,
    createMemo,
    createSignal,
    createUniqueId,
    For,
    Show,
} from "solid-js";

import { useDocsSlots } from "../styling.js";

const CODE_TABS_SLOTS = {
    root: "pf-docs-code-tabs",
    list: "pf-docs-code-tabs-list",
    tab: "pf-docs-code-tabs-tab",
    panel: "pf-docs-code-tabs-panel",
} as const;

export interface CodeTabItem {
    readonly value: string;
    readonly label?: string | undefined;
    readonly content: JSX.Element;
}

export interface CodeTabsProps {
    readonly items: readonly CodeTabItem[];
    /** Optional sync group key persisted in `localStorage` (e.g. `"package-manager"`, `"framework"`). */
    readonly groupId?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly value?: string | undefined;
    readonly onValueChange?: ((value: string) => void) | undefined;
    readonly "aria-label"?: string | undefined;
}

/**
 * Accessible code tabs with optional `localStorage` + cross-component sync via `groupId`.
 */
export function CodeTabs(props: CodeTabsProps): JSX.Element {
    const slots = useDocsSlots("docsCodeTabs", CODE_TABS_SLOTS);
    const baseId = createUniqueId();

    const resolveInitial = () => {
        if (props.groupId) {
            const saved = readSyncedTab(props.groupId);
            if (saved && props.items.some((item) => item.value === saved)) {
                return saved;
            }
        }
        return props.defaultValue ?? props.items[0]?.value ?? "";
    };

    const [internalValue, setInternalValue] = createSignal(resolveInitial());

    createEffect(
        () => props.groupId,
        (groupId) => {
            if (!groupId || props.value !== undefined) return;
            const saved = readSyncedTab(groupId);
            if (saved && props.items.some((item) => item.value === saved)) {
                setInternalValue(saved);
            }
            return subscribeSyncedTab(groupId, (next) => {
                if (props.items.some((item) => item.value === next)) {
                    setInternalValue(next);
                }
            });
        },
    );

    const activeValue = createMemo(() => props.value ?? internalValue());
    const activeItem = createMemo(
        () =>
            props.items.find((item) => item.value === activeValue()) ??
            props.items[0],
    );

    const selectTab = (nextValue: string) => {
        if (props.value === undefined) {
            setInternalValue(nextValue);
        }
        if (props.groupId) {
            writeSyncedTab(props.groupId, nextValue);
        }
        props.onValueChange?.(nextValue);
    };

    return (
        <Show when={props.items.length > 0}>
            <div class={slots().root} data-group-id={props.groupId}>
                <div
                    role="tablist"
                    aria-label={
                        props["aria-label"] ?? props.groupId ?? "Code tabs"
                    }
                    class={slots().list}
                >
                    <For each={props.items}>
                        {(item, idx) => {
                            const isSelected = () =>
                                activeItem()?.value === item.value;
                            return (
                                <button
                                    id={`${baseId}-tab-${item.value}`}
                                    type="button"
                                    role="tab"
                                    aria-selected={
                                        isSelected() ? "true" : "false"
                                    }
                                    aria-controls={`${baseId}-panel-${item.value}`}
                                    tabindex={isSelected() ? 0 : -1}
                                    data-selected={
                                        isSelected() ? "" : undefined
                                    }
                                    class={slots().tab}
                                    onClick={() => selectTab(item.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === "ArrowRight") {
                                            event.preventDefault();
                                            const next =
                                                props.items[
                                                    (idx() + 1) %
                                                        props.items.length
                                                ];
                                            if (next) selectTab(next.value);
                                        } else if (event.key === "ArrowLeft") {
                                            event.preventDefault();
                                            const prev =
                                                props.items[
                                                    (idx() -
                                                        1 +
                                                        props.items.length) %
                                                        props.items.length
                                                ];
                                            if (prev) selectTab(prev.value);
                                        }
                                    }}
                                >
                                    {item.label ?? item.value}
                                </button>
                            );
                        }}
                    </For>
                </div>
                <Show when={activeItem()}>
                    {(item) => (
                        <div
                            id={`${baseId}-panel-${item().value}`}
                            role="tabpanel"
                            aria-labelledby={`${baseId}-tab-${item().value}`}
                            class={slots().panel}
                        >
                            {item().content}
                        </div>
                    )}
                </Show>
            </div>
        </Show>
    );
}
