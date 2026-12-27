import { findBreadcrumbs, type BreadcrumbItem } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import type { JSX } from "@solidjs/web";
import { ChevronRight } from "lucide";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const BREADCRUMBS_SLOTS = {
    root: "pf-docs-breadcrumbs",
    link: "pf-docs-breadcrumbs-link",
    current: "pf-docs-breadcrumbs-current",
    separator: "pf-docs-breadcrumbs-separator",
} as const;

export interface BreadcrumbsClassNames {
    readonly root: string;
    readonly link: string;
    readonly current: string;
    readonly separator: string;
}

export interface BreadcrumbsSlotData {
    readonly items: readonly BreadcrumbItem[];
    readonly url: string;
    readonly classes: BreadcrumbsClassNames;
}

export interface BreadcrumbsItemSlotProps extends BreadcrumbsSlotData {
    readonly item: BreadcrumbItem;
    readonly index: number;
    readonly isLast: boolean;
}

export interface BreadcrumbsSeparatorSlotProps extends BreadcrumbsSlotData {
    readonly index: number;
}

export interface BreadcrumbsSlots {
    readonly item?:
        | ((props: BreadcrumbsItemSlotProps) => JSX.Element)
        | undefined;
    readonly separator?:
        | ((props: BreadcrumbsSeparatorSlotProps) => JSX.Element)
        | undefined;
}

export interface BreadcrumbsItemProps {
    readonly item: BreadcrumbItem;
    readonly isLast: boolean;
    readonly classes?: BreadcrumbsClassNames | undefined;
}

export interface BreadcrumbsSeparatorProps {
    readonly classes?: BreadcrumbsClassNames | undefined;
}

export interface BreadcrumbsProps {
    readonly url?: string | undefined;
    readonly slots?: BreadcrumbsSlots | undefined;
}

function extendBreadcrumbsSlotData<T extends object>(
    base: BreadcrumbsSlotData,
    extra: T,
): BreadcrumbsSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as BreadcrumbsSlotData & T;
}

export function BreadcrumbsSeparator(
    props: BreadcrumbsSeparatorProps,
): JSX.Element {
    const classes = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);

    return (
        <span aria-hidden="true" class={(props.classes ?? classes()).separator}>
            <LucideIcon icon={ChevronRight} size={14} />
        </span>
    );
}

export function BreadcrumbsItem(props: BreadcrumbsItemProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);
    const resolved = () => props.classes ?? classes();
    const Link = ctx.adapter.Link;

    return (
        <Show
            when={!props.isLast ? props.item.url : undefined}
            fallback={
                <span
                    class={resolved().current}
                    data-current={props.isLast ? "true" : undefined}
                >
                    {props.item.name}
                </span>
            }
        >
            {(url) => (
                <Link href={url()} class={resolved().link}>
                    {props.item.name}
                </Link>
            )}
        </Show>
    );
}

export function Breadcrumbs(props: BreadcrumbsProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;
    const resolvedUrl = () => props.url ?? pathname();

    const items = createMemo(() => findBreadcrumbs(ctx.tree(), resolvedUrl()));

    const slotData: BreadcrumbsSlotData = {
        get items() {
            return items();
        },
        get url() {
            return resolvedUrl();
        },
        get classes() {
            return classes();
        },
    };

    return (
        <Show when={items().length > 1}>
            <nav aria-label="Breadcrumb" class={classes().root}>
                <For each={items()} keyed={false}>
                    {(item, idx) => (
                        <>
                            <Show when={idx > 0}>
                                {props.slots?.separator ? (
                                    props.slots.separator(
                                        extendBreadcrumbsSlotData(slotData, {
                                            index: idx,
                                        }),
                                    )
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        class={classes().separator}
                                    >
                                        <LucideIcon
                                            icon={ChevronRight}
                                            size={14}
                                        />
                                    </span>
                                )}
                            </Show>
                            {props.slots?.item ? (
                                props.slots.item(
                                    extendBreadcrumbsSlotData(slotData, {
                                        get item() {
                                            return item();
                                        },
                                        index: idx,
                                        get isLast() {
                                            return idx === items().length - 1;
                                        },
                                    }),
                                )
                            ) : (
                                <Show
                                    when={
                                        idx < items().length - 1
                                            ? item().url
                                            : undefined
                                    }
                                    fallback={
                                        <span
                                            class={classes().current}
                                            data-current={
                                                idx === items().length - 1
                                                    ? "true"
                                                    : undefined
                                            }
                                        >
                                            {item().name}
                                        </span>
                                    }
                                >
                                    {(url) => (
                                        <Link
                                            href={url()}
                                            class={classes().link}
                                        >
                                            {item().name}
                                        </Link>
                                    )}
                                </Show>
                            )}
                        </>
                    )}
                </For>
            </nav>
        </Show>
    );
}
