import type { TocEntry } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { IconButton } from "@pureform/solid-web/icon-button";
import { SideSheet } from "@pureform/solid-web/side-sheet";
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
    readonly header?: ((props: TocSlotData) => JSX.Element) | undefined;
    readonly progress?: ((props: TocSlotData) => JSX.Element) | undefined;
    readonly list?: ((props: TocListSlotProps) => JSX.Element) | undefined;
    readonly item?: ((props: TocItemSlotProps) => JSX.Element) | undefined;
    readonly mobileTrigger?: ((props: TocSlotData) => JSX.Element) | undefined;
    readonly mobileSheet?: ((props: TocSlotData) => JSX.Element) | undefined;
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
        | ((item: TocEntry, index: number, active: boolean) => JSX.Element)
        | undefined;
}

export interface TocContentProps {
    readonly items: readonly TocEntry[];
    readonly activeId: string | undefined;
    readonly progressPercent: number;
    readonly title: string;
    readonly classes?: TocClassNames | undefined;
    readonly onSelect?: (() => void) | undefined;
    readonly headerNode?: JSX.Element;
    readonly progressNode?: JSX.Element;
    readonly listNode?: JSX.Element;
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
    readonly children?: JSX.Element;
}

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string | undefined;
    readonly slots?: TocSlots | undefined;
}

function extendTocSlotData<T extends object>(
    base: TocSlotData,
    extra: T,
): TocSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as TocSlotData & T;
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

export function TocHeader(props: TocHeaderProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <div class={resolved().header}>
            <div class={resolved().title}>{props.title}</div>
            <span aria-hidden="true">{props.progressPercent}%</span>
        </div>
    );
}

export function TocProgress(props: TocProgressProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <div
            class={resolved().progressTrack}
            role="progressbar"
            aria-label="Reading progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={props.progressPercent}
        >
            <div
                class={resolved().progressFill}
                style={{ width: `${props.progressPercent}%` }}
            />
        </div>
    );
}

export function TocList(props: TocListProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <ul class={resolved().list}>
            <For each={props.items} keyed={false}>
                {(item, idx) => {
                    const isActive = () => props.activeId === item().id;
                    return (
                        <Show
                            when={props.renderItem}
                            fallback={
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
                                        class={resolved().link}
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
                            }
                        >
                            {(renderItem) =>
                                renderItem()(item(), idx, isActive())
                            }
                        </Show>
                    );
                }}
            </For>
        </ul>
    );
}

export function TocContent(props: TocContentProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <>
            {props.headerNode !== undefined ? (
                props.headerNode
            ) : (
                <TocHeader
                    title={props.title}
                    progressPercent={props.progressPercent}
                    classes={resolved()}
                />
            )}
            {props.progressNode !== undefined ? (
                props.progressNode
            ) : (
                <TocProgress
                    progressPercent={props.progressPercent}
                    classes={resolved()}
                />
            )}
            {props.listNode !== undefined ? (
                props.listNode
            ) : (
                <TocList
                    items={props.items}
                    activeId={props.activeId}
                    classes={resolved()}
                    onSelect={props.onSelect}
                />
            )}
        </>
    );
}

export function TocMobileTrigger(props: TocMobileTriggerProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <button
            type="button"
            class={resolved().fab}
            aria-label="Open table of contents"
            aria-expanded={props.sheetOpen ? "true" : "false"}
            onClick={props.toggleSheet}
        >
            <svg
                class={resolved().fabRing}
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
                    stroke-dashoffset={`${RING_CIRCUMFERENCE * (1 - props.progress)}`}
                    transform="rotate(-90 26 26)"
                />
            </svg>
            <LucideIcon icon={List} size={20} />
        </button>
    );
}

export function TocMobileSheet(props: TocMobileSheetProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <SideSheet.Root
            side="end"
            open={props.sheetOpen}
            onOpenChange={(details) => props.setSheetOpen(details.open)}
        >
            <SideSheet.Backdrop />
            <SideSheet.Positioner>
                <SideSheet.Content>
                    <SideSheet.Header>
                        <SideSheet.Headline>{props.title}</SideSheet.Headline>
                        <SideSheet.CloseTrigger
                            as={IconButton}
                            aria-label="Close table of contents"
                            icon={<LucideIcon icon={X} size={20} />}
                        />
                    </SideSheet.Header>
                    <SideSheet.Body>
                        <div class={resolved().sheetBody}>{props.children}</div>
                    </SideSheet.Body>
                </SideSheet.Content>
            </SideSheet.Positioner>
        </SideSheet.Root>
    );
}

export function Toc(props: TocProps): JSX.Element {
    const classes = useDocsSlots("docsToc", TOC_SLOTS);
    const [activeId, setActiveId] = createSignal<string | undefined>(
        () => props.items[0]?.id,
    );
    const [progress, setProgress] = createSignal(0);
    const [sheetOpen, setSheetOpen] = createSignal(false);

    const toggleSheet = () => setSheetOpen((open) => !open);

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

    const slotData: TocSlotData = {
        get items() {
            return props.items;
        },
        get activeId() {
            return activeId();
        },
        get progress() {
            return progress();
        },
        get progressPercent() {
            return progressPercent();
        },
        get title() {
            return heading();
        },
        get sheetOpen() {
            return sheetOpen();
        },
        setSheetOpen,
        toggleSheet,
        get classes() {
            return classes();
        },
    };

    const renderList = (onSelect?: () => void): JSX.Element => {
        if (props.slots?.list) {
            return props.slots.list(extendTocSlotData(slotData, { onSelect }));
        }
        return (
            <TocList
                items={props.items}
                activeId={activeId()}
                classes={classes()}
                onSelect={onSelect}
                renderItem={
                    props.slots?.item
                        ? (item, index, active) =>
                              props.slots!.item!(
                                  extendTocSlotData(slotData, {
                                      item,
                                      index,
                                      active,
                                      onSelect,
                                  }),
                              )
                        : undefined
                }
            />
        );
    };

    const renderContent = (
        contentTitle: string,
        onSelect?: () => void,
    ): JSX.Element => (
        <TocContent
            items={props.items}
            activeId={activeId()}
            progressPercent={progressPercent()}
            title={contentTitle}
            classes={classes()}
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
        <Show when={props.items.length > 0}>
            <aside aria-label="Table of contents" class={classes().root}>
                {renderContent(heading())}
            </aside>

            {props.slots?.mobileTrigger ? (
                props.slots.mobileTrigger(slotData)
            ) : (
                <TocMobileTrigger
                    progress={progress()}
                    sheetOpen={sheetOpen()}
                    toggleSheet={toggleSheet}
                    classes={classes()}
                />
            )}

            {props.slots?.mobileSheet ? (
                props.slots.mobileSheet(slotData)
            ) : (
                <TocMobileSheet
                    title={heading()}
                    sheetOpen={sheetOpen()}
                    setSheetOpen={setSheetOpen}
                    classes={classes()}
                >
                    {renderContent("Reading progress", () =>
                        setSheetOpen(false),
                    )}
                </TocMobileSheet>
            )}
        </Show>
    );
}
