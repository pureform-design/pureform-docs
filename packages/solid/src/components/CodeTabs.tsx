import {
    readSyncedTab,
    resolveInitialSyncedTab,
    subscribeSyncedTab,
    writeSyncedTab,
} from "@pureform-docs/core";
import { Tabs } from "@pureform/solid/tabs";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

import { useDocsSlots } from "../styling.js";

const CODE_TABS_SLOTS = {
    root: "pf-docs-code-tabs",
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
 * Accessible code tabs built on `@pureform/solid/tabs` with optional `localStorage`
 * and cross-component sync via `groupId`.
 */
export function CodeTabs(props: CodeTabsProps): JSX.Element {
    const slots = useDocsSlots("docsCodeTabs", CODE_TABS_SLOTS);

    const [internalValue, setInternalValue] = createSignal(
        resolveInitialSyncedTab(
            props.items.map((item) => item.value),
            props.defaultValue,
            props.groupId,
        ),
    );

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
            <Tabs.Root
                variant="secondary"
                value={activeValue()}
                onValueChange={(details) => {
                    if (details.value) selectTab(details.value);
                }}
                class={slots().root}
                data-group-id={props.groupId}
            >
                <Tabs.List
                    aria-label={
                        props["aria-label"] ?? props.groupId ?? "Code tabs"
                    }
                >
                    <For each={props.items}>
                        {(item) => (
                            <Tabs.Tab value={item.value}>
                                <Tabs.Label>
                                    {item.label ?? item.value}
                                </Tabs.Label>
                                <Tabs.Indicator />
                            </Tabs.Tab>
                        )}
                    </For>
                </Tabs.List>
                <For each={props.items}>
                    {(item) => (
                        <Tabs.Content value={item.value} class={slots().panel}>
                            {item.content}
                        </Tabs.Content>
                    )}
                </For>
            </Tabs.Root>
        </Show>
    );
}
