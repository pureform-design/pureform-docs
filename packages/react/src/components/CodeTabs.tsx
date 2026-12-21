"use client";

import {
    readSyncedTab,
    subscribeSyncedTab,
    writeSyncedTab,
} from "@pureform-docs/core";
import { useCallback, useEffect, useId, useState, type ReactNode } from "react";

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
 * Accessible code tabs with optional `localStorage` + cross-component sync via `groupId`.
 */
export function CodeTabs(props: CodeTabsProps): ReactNode {
    const slots = useDocsSlots("docsCodeTabs", CODE_TABS_SLOTS);
    const baseId = useId();
    const fallbackValue = props.defaultValue ?? props.items[0]?.value ?? "";

    const [internalValue, setInternalValue] = useState<string>(() => {
        if (props.groupId) {
            const saved = readSyncedTab(props.groupId);
            if (saved && props.items.some((item) => item.value === saved)) {
                return saved;
            }
        }
        return fallbackValue;
    });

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
    const activeItem =
        props.items.find((item) => item.value === activeValue) ??
        props.items[0];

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

    return (
        <div className={slots.root} data-group-id={props.groupId}>
            <div
                role="tablist"
                aria-label={props["aria-label"] ?? props.groupId ?? "Code tabs"}
                className={slots.list}
            >
                {props.items.map((item, idx) => {
                    const isSelected = activeItem?.value === item.value;
                    return (
                        <button
                            key={item.value}
                            id={`${baseId}-tab-${item.value}`}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            aria-controls={`${baseId}-panel-${item.value}`}
                            tabIndex={isSelected ? 0 : -1}
                            data-selected={isSelected ? "" : undefined}
                            className={slots.tab}
                            onClick={() => selectTab(item.value)}
                            onKeyDown={(event) => {
                                if (event.key === "ArrowRight") {
                                    event.preventDefault();
                                    const next =
                                        props.items[
                                            (idx + 1) % props.items.length
                                        ];
                                    if (next) selectTab(next.value);
                                } else if (event.key === "ArrowLeft") {
                                    event.preventDefault();
                                    const prev =
                                        props.items[
                                            (idx - 1 + props.items.length) %
                                                props.items.length
                                        ];
                                    if (prev) selectTab(prev.value);
                                }
                            }}
                        >
                            {item.label ?? item.value}
                        </button>
                    );
                })}
            </div>
            {activeItem ? (
                <div
                    id={`${baseId}-panel-${activeItem.value}`}
                    role="tabpanel"
                    aria-labelledby={`${baseId}-tab-${activeItem.value}`}
                    className={slots.panel}
                >
                    {activeItem.content}
                </div>
            ) : null}
        </div>
    );
}
