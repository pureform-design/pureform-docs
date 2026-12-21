"use client";

import {
    readSyncedTab,
    resolveInitialSyncedTab,
    subscribeSyncedTab,
    writeSyncedTab,
} from "@pureform-docs/core";
import { MdxTab, MdxTabs, Tabs, useMdxTokens } from "@pureform-mdx/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useDocsSlots } from "../styling.js";

const CODE_TABS_SLOTS = {
    root: "pf-docs-code-tabs",
    panel: "pf-docs-code-tabs-panel",
} as const;

export interface CodeTabItem {
    readonly value: string;
    readonly label?: string | undefined;
    readonly content: ReactNode;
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
 * Accessible code tabs built on `@pureform/react/tabs` with optional `localStorage`
 * and cross-component sync via `groupId`.
 */
export function CodeTabs(props: CodeTabsProps): ReactNode {
    const slots = useDocsSlots("docsCodeTabs", CODE_TABS_SLOTS);
    const tokens = useMdxTokens();
    const values = props.items.map((item) => item.value);

    const [internalValue, setInternalValue] = useState<string>(() =>
        resolveInitialSyncedTab(values, props.defaultValue, props.groupId),
    );

    useEffect(() => {
        if (!props.groupId || props.value !== undefined) return;
        const saved = readSyncedTab(props.groupId);
        if (saved && props.items.some((item) => item.value === saved)) {
            setInternalValue(saved);
        }
        return subscribeSyncedTab(props.groupId, (next) => {
            if (props.items.some((item) => item.value === next)) {
                setInternalValue(next);
            }
        });
    }, [props.groupId, props.items, props.value]);

    const activeValue = props.value ?? internalValue;

    const selectTab = useCallback(
        (nextValue: string) => {
            if (props.value === undefined) {
                setInternalValue(nextValue);
            }
            if (props.groupId) {
                writeSyncedTab(props.groupId, nextValue);
            }
            props.onValueChange?.(nextValue);
        },
        [props],
    );

    if (props.items.length === 0) return null;

    if (
        props.value === undefined &&
        !props.groupId &&
        props.onValueChange === undefined
    ) {
        return (
            <div className={slots.root}>
                <MdxTabs
                    items={props.items.map((item) => ({
                        value: item.value,
                        label: item.label ?? item.value,
                    }))}
                    defaultValue={props.defaultValue}
                    aria-label={props["aria-label"] ?? "Code tabs"}
                >
                    {props.items.map((item) => (
                        <MdxTab key={item.value} value={item.value}>
                            <div className={slots.panel}>{item.content}</div>
                        </MdxTab>
                    ))}
                </MdxTabs>
            </div>
        );
    }

    return (
        <Tabs.Root
            variant="secondary"
            scrollable
            value={activeValue}
            onValueChange={(details) => {
                if (details.value) selectTab(details.value);
            }}
            className={slots.root}
            data-group-id={props.groupId}
        >
            <Tabs.List
                aria-label={props["aria-label"] ?? props.groupId ?? "Code tabs"}
                style={{
                    width: "100%",
                    justifyContent: "flex-start",
                    paddingInlineStart: 0,
                    borderBottom: `1px solid ${tokens.outlineVariant}`,
                }}
            >
                {props.items.map((item) => (
                    <Tabs.Tab
                        key={item.value}
                        value={item.value}
                        style={{ minWidth: 0, boxShadow: "none" }}
                    >
                        <Tabs.Label>{item.label ?? item.value}</Tabs.Label>
                        <Tabs.Indicator />
                    </Tabs.Tab>
                ))}
            </Tabs.List>
            {props.items.map((item) => (
                <MdxTab key={item.value} value={item.value}>
                    <div className={slots.panel}>{item.content}</div>
                </MdxTab>
            ))}
        </Tabs.Root>
    );
}
