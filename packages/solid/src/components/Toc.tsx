import type { TocEntry } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { IconButton } from "@pureform/solid/icon-button";
import { SideSheet } from "@pureform/solid/side-sheet";
import type { JSX } from "@solidjs/web";
import { List, X } from "lucide";
import { createEffect, createSignal, For, Show } from "solid-js";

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
    readonly title?: string | undefined;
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

function TocContent(props: TocContentProps): JSX.Element {
    return (
        <>
            <div class={props.slots.header}>
                <div class={props.slots.title}>{props.title}</div>
                <span aria-hidden="true">{props.progressPercent}%</span>
            </div>
            <div
                class={props.slots.progressTrack}
                role="progressbar"
                aria-label="Reading progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={props.progressPercent}
            >
                <div
                    class={props.slots.progressFill}
                    style={{ width: `${props.progressPercent}%` }}
                />
            </div>
            <ul class={props.slots.list}>
                <For each={props.items} keyed={false}>
                    {(item) => {
                        const isActive = () => props.activeId === item().id;
                        return (
                            <li
                                style={{
                                    "padding-left": `${Math.max(0, item().depth - 2) * 0.75 + 0.75}rem`,
                                    "border-inline-start": isActive()
                                        ? "2px solid currentColor"
                                        : undefined,
                                    "margin-inline-start": isActive()
                                        ? "-1px"
                                        : undefined,
                                }}
                            >
                                <a
                                    href={`#${item().id}`}
                                    class={props.slots.link}
                                    data-active={
                                        isActive() ? "true" : undefined
                                    }
                                    aria-current={
                                        isActive() ? "location" : undefined
                                    }
                                    onClick={props.onSelect}
                                >
                                    {item().title}
                                </a>
                            </li>
                        );
                    }}
                </For>
            </ul>
        </>
    );
}

export function Toc(props: TocProps): JSX.Element {
    const slots = useDocsSlots("docsToc", TOC_SLOTS);
    const [activeId, setActiveId] = createSignal<string | undefined>(
        () => props.items[0]?.id,
    );
    const [progress, setProgress] = createSignal(0);
    const [sheetOpen, setSheetOpen] = createSignal(false);

    createEffect(
        () => props.items,
        (items) => {
            setSheetOpen(false);
            if (typeof window === "undefined" || items.length === 0) {
                setActiveId(items[0]?.id);
                setProgress(0);
                return;
            }

            const update = () => {
                const state = computeScrollState(items);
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
        },
    );

    const progressPercent = () => Math.round(progress() * 100);
    const heading = () => props.title ?? "On this page";

    return (
        <Show when={props.items.length > 0}>
            <aside aria-label="Table of contents" class={slots().root}>
                <TocContent
                    items={props.items}
                    activeId={activeId()}
                    progressPercent={progressPercent()}
                    title={heading()}
                    slots={slots()}
                />
            </aside>

            <button
                type="button"
                class={slots().fab}
                aria-label="Open table of contents"
                aria-expanded={sheetOpen() ? "true" : "false"}
                onClick={() => setSheetOpen((open) => !open)}
            >
                <svg
                    class={slots().fabRing}
                    viewBox="0 0 52 52"
                    aria-hidden="true"
                >
                    <circle
                        cx="26"
                        cy="26"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="currentColor"
                        stroke-opacity="0.18"
                        stroke-width="2.5"
                    />
                    <circle
                        cx="26"
                        cy="26"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        stroke-dasharray={`${RING_CIRCUMFERENCE}`}
                        stroke-dashoffset={`${RING_CIRCUMFERENCE * (1 - progress())}`}
                        transform="rotate(-90 26 26)"
                    />
                </svg>
                <LucideIcon icon={List} size={20} />
            </button>

            <SideSheet.Root
                side="end"
                open={sheetOpen()}
                onOpenChange={(details) => setSheetOpen(details.open)}
            >
                <SideSheet.Backdrop />
                <SideSheet.Positioner>
                    <SideSheet.Content>
                        <SideSheet.Header>
                            <SideSheet.Headline>{heading()}</SideSheet.Headline>
                            <SideSheet.CloseTrigger
                                as={IconButton}
                                aria-label="Close table of contents"
                                icon={<LucideIcon icon={X} size={20} />}
                            />
                        </SideSheet.Header>
                        <SideSheet.Body>
                            <div class={slots().sheetBody}>
                                <TocContent
                                    items={props.items}
                                    activeId={activeId()}
                                    progressPercent={progressPercent()}
                                    title="Reading progress"
                                    slots={slots()}
                                    onSelect={() => setSheetOpen(false)}
                                />
                            </div>
                        </SideSheet.Body>
                    </SideSheet.Content>
                </SideSheet.Positioner>
            </SideSheet.Root>
        </Show>
    );
}
