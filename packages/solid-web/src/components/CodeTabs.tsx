import {
    readSyncedTab,
    resolveInitialSyncedTab,
    subscribeSyncedTab,
    writeSyncedTab,
} from "@pureform-docs/core";
import { MdxTab, MdxTabs, Tabs, useMdxTokens } from "@pureform-mdx/solid-web";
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
    const tokens = useMdxTokens();

    // Memoize `props.items` once inside this reactive owner: in Solid JSX,
    // `items={[{ value, content: <CodeBlock /> }]}` compiles to a getter that
    // instantiates child components on every read, so reading `props.items`
    // inside event handlers (e.g. `subscribeSyncedTab`) would run without an
    // owner and lose `<PureformProvider>` context.
    const items = createMemo(() => props.items);
    const itemValues = createMemo(() => items().map((item) => item.value));

    const [internalValue, setInternalValue] = createSignal(() =>
        resolveInitialSyncedTab(
            itemValues(),
            props.defaultValue,
            props.groupId,
        ),
    );

    createEffect(
        () => ({
            groupId: props.groupId,
            controlled: props.value !== undefined,
            values: itemValues(),
        }),
        ({ groupId, controlled, values }) => {
            if (!groupId || controlled) return;
            const saved = readSyncedTab(groupId);
            if (saved && values.includes(saved)) {
                setInternalValue(saved);
            }
            return subscribeSyncedTab(groupId, (next) => {
                if (values.includes(next)) {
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

    const useUncontrolledMdxTabs = createMemo(
        () =>
            props.value === undefined &&
            !props.groupId &&
            props.onValueChange === undefined,
    );

    return (
        <Show when={items().length > 0}>
            <Show
                when={!useUncontrolledMdxTabs()}
                fallback={
                    <div class={slots().root}>
                        <MdxTabs
                            items={items().map((item) => ({
                                value: item.value,
                                label: item.label ?? item.value,
                            }))}
                            defaultValue={props.defaultValue}
                            aria-label={props["aria-label"] ?? "Code tabs"}
                        >
                            <For each={items()}>
                                {(item) => (
                                    <MdxTab value={item.value}>
                                        <div class={slots().panel}>
                                            {item.content}
                                        </div>
                                    </MdxTab>
                                )}
                            </For>
                        </MdxTabs>
                    </div>
                }
            >
                <Tabs.Root
                    scrollable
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
                        style={{
                            width: "100%",
                            "justify-content": "flex-start",
                            "padding-inline-start": "0",
                            "border-bottom": `1px solid ${tokens().outlineVariant}`,
                        }}
                    >
                        <For each={items()}>
                            {(item) => (
                                <Tabs.Tab
                                    value={item.value}
                                    style={{
                                        "min-width": "0",
                                        "box-shadow": "none",
                                    }}
                                >
                                    <Tabs.Label>
                                        {item.label ?? item.value}
                                    </Tabs.Label>
                                    <Tabs.Indicator />
                                </Tabs.Tab>
                            )}
                        </For>
                    </Tabs.List>
                    <For each={items()}>
                        {(item) => (
                            <MdxTab value={item.value}>
                                <div class={slots().panel}>{item.content}</div>
                            </MdxTab>
                        )}
                    </For>
                </Tabs.Root>
            </Show>
        </Show>
    );
}
