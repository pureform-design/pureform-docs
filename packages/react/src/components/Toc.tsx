"use client";

import type { TocEntry } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { SideSheet } from "@pureform/react/side-sheet";
import { List } from "lucide";
import { useEffect, useState, type ReactNode } from "react";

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

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string;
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

interface TocContentProps {
    readonly items: readonly TocEntry[];
    readonly activeId: string | undefined;
    readonly progressPercent: number;
    readonly title: string;
    readonly slots: Readonly<Record<keyof typeof TOC_SLOTS, string>>;
    readonly onSelect?: (() => void) | undefined;
}

function TocContent(props: TocContentProps): ReactNode {
    return (
        <>
            <div className={props.slots.header}>
                <div className={props.slots.title}>{props.title}</div>
                <span aria-hidden="true">{props.progressPercent}%</span>
            </div>
            <div
                className={props.slots.progressTrack}
                role="progressbar"
                aria-label="Reading progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={props.progressPercent}
            >
                <div
                    className={props.slots.progressFill}
                    style={{ width: `${props.progressPercent}%` }}
                />
            </div>
            <ul className={props.slots.list}>
                {props.items.map((entry) => {
                    const isActive = props.activeId === entry.id;
                    return (
                        <li
                            key={entry.id}
                            style={{
                                paddingLeft: `${0.75 + Math.max(0, entry.depth - 2) * 0.75}rem`,
                                borderInlineStart: isActive
                                    ? "2px solid currentColor"
                                    : undefined,
                                marginInlineStart: isActive
                                    ? "-1px"
                                    : undefined,
                            }}
                        >
                            <a
                                href={`#${entry.id}`}
                                className={props.slots.link}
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
        </>
    );
}

/**
 * Right-rail Table of Contents with reading progress indicator and mobile right-side SideSheet.
 */
export function Toc(props: TocProps): ReactNode {
    const slots = useDocsSlots("docsToc", TOC_SLOTS);
    const [activeId, setActiveId] = useState<string | undefined>(
        props.items[0]?.id,
    );
    const [progress, setProgress] = useState(0);
    const [sheetOpen, setSheetOpen] = useState(false);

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

    return (
        <>
            <aside aria-label="Table of contents" className={slots.root}>
                <TocContent
                    items={props.items}
                    activeId={activeId}
                    progressPercent={progressPercent}
                    title={heading}
                    slots={slots}
                />
            </aside>

            <button
                type="button"
                className={slots.fab}
                aria-label="Open table of contents"
                aria-expanded={sheetOpen}
                onClick={() => setSheetOpen((open) => !open)}
            >
                <svg
                    className={slots.fabRing}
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
                        strokeDashoffset={`${RING_CIRCUMFERENCE * (1 - progress)}`}
                        transform="rotate(-90 26 26)"
                    />
                </svg>
                <LucideIcon icon={List} size={20} />
            </button>

            <SideSheet
                side="end"
                open={sheetOpen}
                onOpenChange={(details) => setSheetOpen(details.open)}
                headline={heading}
                closeLabel="Close table of contents"
                body={
                    <div className={slots.sheetBody}>
                        <TocContent
                            items={props.items}
                            activeId={activeId}
                            progressPercent={progressPercent}
                            title="Reading progress"
                            slots={slots}
                            onSelect={() => setSheetOpen(false)}
                        />
                    </div>
                }
            />
        </>
    );
}
