"use client";

import type { TocEntry } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { SideSheet } from "@pureform/react-web/side-sheet";
import { List } from "lucide";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useDocsSlots } from "../styling.js";

const TOC_SLOTS = {
    root: "pf-docs-toc",
    header: "pf-docs-toc-header",
    title: "pf-docs-toc-title",
    progressTrack: "pf-docs-toc-progress-track",
    progressFill: "pf-docs-toc-progress-fill",
    list: "pf-docs-toc-list",
    link: "pf-docs-toc-link",
    fab: "pf-docs-toc-fab",
    fabRing: "pf-docs-toc-fab-ring",
    sheetBody: "pf-docs-toc-sheet-body",
} as const;

const RING_RADIUS = 23;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export interface TocClassNames {
    readonly root: string;
    readonly header: string;
    readonly title: string;
    readonly progressTrack: string;
    readonly progressFill: string;
    readonly list: string;
    readonly link: string;
    readonly fab: string;
    readonly fabRing: string;
    readonly sheetBody: string;
}

export interface TocSlotData {
    readonly items: readonly TocEntry[];
    readonly activeId: string | undefined;
    readonly progress: number;
    readonly progressPercent: number;
    readonly title: string;
    readonly sheetOpen: boolean;
    readonly setSheetOpen: (open: boolean) => void;
    readonly toggleSheet: () => void;
    readonly classes: TocClassNames;
}

export interface TocListSlotProps extends TocSlotData {
    readonly onSelect?: (() => void) | undefined;
}

export interface TocItemSlotProps extends TocSlotData {
    readonly item: TocEntry;
    readonly index: number;
    readonly active: boolean;
    readonly onSelect?: (() => void) | undefined;
}

export interface TocSlots {
    readonly header?: ((props: TocSlotData) => ReactNode) | undefined;
    readonly progress?: ((props: TocSlotData) => ReactNode) | undefined;
    readonly list?: ((props: TocListSlotProps) => ReactNode) | undefined;
    readonly item?: ((props: TocItemSlotProps) => ReactNode) | undefined;
    readonly mobileTrigger?: ((props: TocSlotData) => ReactNode) | undefined;
    readonly mobileSheet?: ((props: TocSlotData) => ReactNode) | undefined;
}

export interface TocHeaderProps {
    readonly title: string;
    readonly progressPercent: number;
    readonly classes?: TocClassNames | undefined;
}

export interface TocProgressProps {
    readonly progressPercent: number;
    readonly classes?: TocClassNames | undefined;
}

export interface TocListProps {
    readonly items: readonly TocEntry[];
    readonly activeId: string | undefined;
    readonly classes?: TocClassNames | undefined;
    readonly onSelect?: (() => void) | undefined;
    readonly renderItem?:
        | ((item: TocEntry, index: number, active: boolean) => ReactNode)
        | undefined;
}

export interface TocContentProps {
    readonly items: readonly TocEntry[];
    readonly activeId: string | undefined;
    readonly progressPercent: number;
    readonly title: string;
    readonly classes?: TocClassNames | undefined;
    readonly onSelect?: (() => void) | undefined;
    readonly headerNode?: ReactNode;
    readonly progressNode?: ReactNode;
    readonly listNode?: ReactNode;
}

export interface TocMobileTriggerProps {
    readonly progress: number;
    readonly sheetOpen: boolean;
    readonly toggleSheet: () => void;
    readonly classes?: TocClassNames | undefined;
}

export interface TocMobileSheetProps {
    readonly title: string;
    readonly sheetOpen: boolean;
    readonly setSheetOpen: (open: boolean) => void;
    readonly classes?: TocClassNames | undefined;
    readonly children?: ReactNode;
}

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string | undefined;
    readonly slots?: TocSlots | undefined;
}

function computeScrollState(items: readonly TocEntry[]): {
    readonly progress: number;
    readonly activeId: string | undefined;
} {
    if (typeof window === "undefined" || typeof document === "undefined") {
        return { progress: 0, activeId: items[0]?.id };
    }

    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    const progress =
        maxScroll <= 0
            ? 0
            : Math.min(1, Math.max(0, window.scrollY / maxScroll));

    if (items.length === 0) {
        return { progress, activeId: undefined };
    }

    if (maxScroll > 0 && window.scrollY >= maxScroll - 2) {
        return { progress, activeId: items[items.length - 1]?.id };
    }

    let activeId = items[0]?.id;
    for (const item of items) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= 120) {
            activeId = item.id;
        }
    }

    return { progress, activeId };
}

export function TocHeader(props: TocHeaderProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <div className={resolved.header}>
            <div className={resolved.title}>{props.title}</div>
            <span aria-hidden="true">{props.progressPercent}%</span>
        </div>
    );
}

export function TocProgress(props: TocProgressProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <div
            className={resolved.progressTrack}
            role="progressbar"
            aria-label="Reading progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={props.progressPercent}
        >
            <div
                className={resolved.progressFill}
                style={{ width: `${props.progressPercent}%` }}
            />
        </div>
    );
}

export function TocList(props: TocListProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <ul className={resolved.list}>
            {props.items.map((entry, idx) => {
                const isActive = props.activeId === entry.id;
                if (props.renderItem) {
                    return props.renderItem(entry, idx, isActive);
                }
                return (
                    <li
                        key={entry.id}
                        style={{
                            paddingLeft: `${0.75 + Math.max(0, entry.depth - 2) * 0.75}rem`,
                            borderInlineStart: isActive
                                ? "2px solid currentColor"
                                : undefined,
                            marginInlineStart: isActive ? "-1px" : undefined,
                        }}
                    >
                        <a
                            href={`#${entry.id}`}
                            className={resolved.link}
                            data-active={isActive ? "true" : undefined}
                            aria-current={isActive ? "location" : undefined}
                            onClick={props.onSelect}
                        >
                            {entry.title}
                        </a>
                    </li>
                );
            })}
        </ul>
    );
}

export function TocContent(props: TocContentProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <>
            {props.headerNode !== undefined ? (
                props.headerNode
            ) : (
                <TocHeader
                    title={props.title}
                    progressPercent={props.progressPercent}
                    classes={resolved}
                />
            )}
            {props.progressNode !== undefined ? (
                props.progressNode
            ) : (
                <TocProgress
                    progressPercent={props.progressPercent}
                    classes={resolved}
                />
            )}
            {props.listNode !== undefined ? (
                props.listNode
            ) : (
                <TocList
                    items={props.items}
                    activeId={props.activeId}
                    classes={resolved}
                    onSelect={props.onSelect}
                />
            )}
        </>
    );
}

export function TocMobileTrigger(props: TocMobileTriggerProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <button
            type="button"
            className={resolved.fab}
            aria-label="Open table of contents"
            aria-expanded={props.sheetOpen}
            onClick={props.toggleSheet}
        >
            <svg
                className={resolved.fabRing}
                viewBox="0 0 52 52"
                aria-hidden="true"
            >
                <circle
                    cx="26"
                    cy="26"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.18"
                    strokeWidth="2.5"
                />
                <circle
                    cx="26"
                    cy="26"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={`${RING_CIRCUMFERENCE}`}
                    strokeDashoffset={`${RING_CIRCUMFERENCE * (1 - props.progress)}`}
                    transform="rotate(-90 26 26)"
                />
            </svg>
            <LucideIcon icon={List} size={20} />
        </button>
    );
}

export function TocMobileSheet(props: TocMobileSheetProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <SideSheet
            side="end"
            open={props.sheetOpen}
            onOpenChange={(details) => props.setSheetOpen(details.open)}
            headline={props.title}
            closeLabel="Close table of contents"
            body={<div className={resolved.sheetBody}>{props.children}</div>}
        />
    );
}

/**
 * Right-rail Table of Contents with reading progress indicator and mobile right-side SideSheet.
 */
export function Toc(props: TocProps): ReactNode {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const [activeId, setActiveId] = useState<string | undefined>(
        props.items[0]?.id,
    );
    const [progress, setProgress] = useState(0);
    const [sheetOpen, setSheetOpen] = useState(false);

    const toggleSheet = useCallback(() => {
        setSheetOpen((open) => !open);
    }, []);

    useEffect(() => {
        setSheetOpen(false);
        if (props.items.length === 0 || typeof window === "undefined") {
            setActiveId(props.items[0]?.id);
            setProgress(0);
            return;
        }

        const update = () => {
            const state = computeScrollState(props.items);
            setProgress(state.progress);
            setActiveId(state.activeId);
        };

        update();
        const rafId = window.requestAnimationFrame(update);
        const observer =
            typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(update)
                : undefined;
        observer?.observe(document.documentElement);
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update, { passive: true });

        return () => {
            window.cancelAnimationFrame(rafId);
            observer?.disconnect();
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, [props.items]);

    if (props.items.length === 0) return null;

    const progressPercent = Math.round(progress * 100);
    const heading = props.title ?? "On this page";

    const slotData: TocSlotData = {
        items: props.items,
        activeId,
        progress,
        progressPercent,
        title: heading,
        sheetOpen,
        setSheetOpen,
        toggleSheet,
        classes,
    };

    const renderList = (onSelect?: () => void): ReactNode => {
        if (props.slots?.list) {
            return props.slots.list({ ...slotData, onSelect });
        }
        return (
            <TocList
                items={props.items}
                activeId={activeId}
                classes={classes}
                onSelect={onSelect}
                renderItem={
                    props.slots?.item
                        ? (item, index, active) =>
                              props.slots!.item!({
                                  ...slotData,
                                  item,
                                  index,
                                  active,
                                  onSelect,
                              })
                        : undefined
                }
            />
        );
    };

    const renderContent = (
        contentTitle: string,
        onSelect?: () => void,
    ): ReactNode => (
        <TocContent
            items={props.items}
            activeId={activeId}
            progressPercent={progressPercent}
            title={contentTitle}
            classes={classes}
            onSelect={onSelect}
            headerNode={
                props.slots?.header ? props.slots.header(slotData) : undefined
            }
            progressNode={
                props.slots?.progress
                    ? props.slots.progress(slotData)
                    : undefined
            }
            listNode={renderList(onSelect)}
        />
    );

    return (
        <>
            <aside aria-label="Table of contents" className={classes.root}>
                {renderContent(heading)}
            </aside>

            {props.slots?.mobileTrigger ? (
                props.slots.mobileTrigger(slotData)
            ) : (
                <TocMobileTrigger
                    progress={progress}
                    sheetOpen={sheetOpen}
                    toggleSheet={toggleSheet}
                    classes={classes}
                />
            )}

            {props.slots?.mobileSheet ? (
                props.slots.mobileSheet(slotData)
            ) : (
                <TocMobileSheet
                    title={heading}
                    sheetOpen={sheetOpen}
                    setSheetOpen={setSheetOpen}
                    classes={classes}
                >
                    {renderContent("Reading progress", () =>
                        setSheetOpen(false),
                    )}
                </TocMobileSheet>
            )}
        </>
    );
}
