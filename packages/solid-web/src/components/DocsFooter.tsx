import {
    findNeighbour,
    type PageTreeItem,
    type ResolvedEditSource,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Card } from "@pureform/solid-web/card";
import { Text } from "@pureform/solid-web/text";
import type { JSX } from "@solidjs/web";
import { ArrowLeft, ArrowRight, SquarePen } from "lucide";
import { createMemo, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const FOOTER_SLOTS = {
    root: "pf-docs-footer",
    meta: "pf-docs-footer-meta",
    metaLink: "pf-docs-footer-meta-link",
    card: "pf-docs-footer-card",
    cardNext: "pf-docs-footer-card pf-docs-footer-card-next",
    label: "pf-docs-footer-label",
    title: "pf-docs-footer-title",
    titleNext: "pf-docs-footer-title pf-docs-footer-title-next",
} as const;

export interface DocsFooterClassNames {
    readonly root: string;
    readonly meta: string;
    readonly metaLink: string;
    readonly card: string;
    readonly cardNext: string;
    readonly label: string;
    readonly title: string;
    readonly titleNext: string;
}

export interface DocsFooterSlotData {
    readonly url: string;
    readonly previous: PageTreeItem | undefined;
    readonly next: PageTreeItem | undefined;
    readonly editUrl: string | undefined;
    readonly editLabel: string;
    readonly editSource: ResolvedEditSource | undefined;
    readonly lastModified: string | undefined;
    readonly formattedLastModified: string | undefined;
    readonly classes: DocsFooterClassNames;
}

export interface DocsFooterEditLinkSlotProps extends DocsFooterSlotData {
    readonly href: string;
    readonly label: string;
}

export interface DocsFooterLastModifiedSlotProps extends DocsFooterSlotData {
    readonly dateTime: string;
    readonly formatted: string;
}

export interface DocsFooterCardSlotProps extends DocsFooterSlotData {
    readonly direction: "previous" | "next";
    readonly item: PageTreeItem;
}

export interface DocsFooterSlots {
    readonly meta?: ((props: DocsFooterSlotData) => JSX.Element) | undefined;
    readonly editLink?:
        | ((props: DocsFooterEditLinkSlotProps) => JSX.Element)
        | undefined;
    readonly lastModified?:
        | ((props: DocsFooterLastModifiedSlotProps) => JSX.Element)
        | undefined;
    readonly pagination?:
        | ((props: DocsFooterSlotData) => JSX.Element)
        | undefined;
    readonly previous?:
        | ((props: DocsFooterCardSlotProps) => JSX.Element)
        | undefined;
    readonly next?:
        | ((props: DocsFooterCardSlotProps) => JSX.Element)
        | undefined;
}

export interface DocsFooterMetaProps {
    readonly editUrl?: string | undefined;
    readonly editLabel?: string | undefined;
    readonly editSource?: string | ResolvedEditSource | undefined;
    readonly lastModified?: string | undefined;
    readonly formattedLastModified?: string | undefined;
    readonly classes?: DocsFooterClassNames | undefined;
    readonly editLink?: JSX.Element;
    readonly lastModifiedNode?: JSX.Element;
}

export interface DocsFooterCardProps {
    readonly direction: "previous" | "next";
    readonly item: PageTreeItem;
    readonly classes?: DocsFooterClassNames | undefined;
}

export interface DocsFooterPaginationProps {
    readonly previous?: PageTreeItem | undefined;
    readonly next?: PageTreeItem | undefined;
    readonly classes?: DocsFooterClassNames | undefined;
    readonly previousNode?: JSX.Element;
    readonly nextNode?: JSX.Element;
}

export interface DocsFooterProps {
    readonly url?: string | undefined;
    readonly editUrl?: string | undefined;
    readonly editLabel?: string | undefined;
    readonly editSource?: string | ResolvedEditSource | undefined;
    readonly lastModified?: string | undefined;
    readonly slots?: DocsFooterSlots | undefined;
}

function normalizeEditSource(
    editSource: string | ResolvedEditSource | undefined,
    editUrl: string | undefined,
    editLabel: string | undefined,
): ResolvedEditSource | undefined {
    const base =
        typeof editSource === "string" ? { url: editSource } : editSource;
    const url = editUrl ?? base?.url;
    if (!url) return undefined;
    return {
        ...base,
        url,
        ...(editLabel !== undefined ? { label: editLabel } : {}),
    };
}

function formatLastModified(raw: string): string {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function extendFooterSlotData<T extends object>(
    base: DocsFooterSlotData,
    extra: T,
): DocsFooterSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as DocsFooterSlotData & T;
}

export function DocsFooterMeta(props: DocsFooterMetaProps): JSX.Element {
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const resolved = () => props.classes ?? classes();
    const resolvedEdit = () =>
        normalizeEditSource(props.editSource, props.editUrl, props.editLabel);
    const formatted = () =>
        props.formattedLastModified ??
        (props.lastModified
            ? formatLastModified(props.lastModified)
            : undefined);

    return (
        <Show
            when={
                props.editLink !== undefined ||
                props.lastModifiedNode !== undefined ||
                resolvedEdit() ||
                props.lastModified
            }
        >
            <div class={resolved().meta}>
                {props.editLink !== undefined ? (
                    props.editLink
                ) : (
                    <Show when={resolvedEdit()}>
                        {(source) => (
                            <a
                                href={source().url}
                                target="_blank"
                                rel="noopener noreferrer"
                                class={resolved().metaLink}
                            >
                                <LucideIcon icon={SquarePen} size={14} />
                                {source().label ?? "Edit this page"}
                            </a>
                        )}
                    </Show>
                )}
                {props.lastModifiedNode !== undefined ? (
                    props.lastModifiedNode
                ) : (
                    <Show when={props.lastModified}>
                        {(modified) => (
                            <time datetime={modified()}>
                                Last updated {formatted()}
                            </time>
                        )}
                    </Show>
                )}
            </div>
        </Show>
    );
}

export function DocsFooterCard(props: DocsFooterCardProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const resolved = () => props.classes ?? classes();
    const Link = ctx.adapter.Link;
    const isNext = () => props.direction === "next";

    return (
        <Link
            href={props.item.url}
            prefetch={ctx.prefetch() ?? "viewport"}
            class={isNext() ? resolved().cardNext : resolved().card}
        >
            <Card.Root variant="outlined" interactive>
                <Text as="span" textStyle="labelSmall" class={resolved().label}>
                    {isNext() ? "Next" : "Previous"}
                </Text>
                <Text
                    as="span"
                    textStyle="titleSmall"
                    class={isNext() ? resolved().titleNext : resolved().title}
                >
                    <Show when={!isNext()}>
                        <LucideIcon icon={ArrowLeft} size={16} />
                    </Show>
                    {props.item.name}
                    <Show when={isNext()}>
                        <LucideIcon icon={ArrowRight} size={16} />
                    </Show>
                </Text>
            </Card.Root>
        </Link>
    );
}

export function DocsFooterPagination(
    props: DocsFooterPaginationProps,
): JSX.Element {
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <Show
            when={
                props.previousNode !== undefined ||
                props.nextNode !== undefined ||
                props.previous ||
                props.next
            }
        >
            <nav aria-label="Page pagination" class={resolved().root}>
                {props.previousNode !== undefined ? (
                    props.previousNode
                ) : (
                    <Show when={props.previous}>
                        {(prev) => (
                            <DocsFooterCard
                                direction="previous"
                                item={prev()}
                                classes={resolved()}
                            />
                        )}
                    </Show>
                )}
                {props.nextNode !== undefined ? (
                    props.nextNode
                ) : (
                    <Show when={props.next}>
                        {(next) => (
                            <DocsFooterCard
                                direction="next"
                                item={next()}
                                classes={resolved()}
                            />
                        )}
                    </Show>
                )}
            </nav>
        </Show>
    );
}

export function DocsFooter(props: DocsFooterProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const resolvedUrl = () => props.url ?? pathname();

    const neighbour = createMemo(() =>
        findNeighbour(ctx.tree(), resolvedUrl()),
    );

    const formattedLastModified = createMemo(() =>
        props.lastModified ? formatLastModified(props.lastModified) : undefined,
    );

    const resolvedEdit = createMemo(() =>
        normalizeEditSource(props.editSource, props.editUrl, props.editLabel),
    );

    const slotData: DocsFooterSlotData = {
        get url() {
            return resolvedUrl();
        },
        get previous() {
            return neighbour().previous;
        },
        get next() {
            return neighbour().next;
        },
        get editUrl() {
            return resolvedEdit()?.url;
        },
        get editLabel() {
            return resolvedEdit()?.label ?? "Edit this page";
        },
        get editSource() {
            return resolvedEdit();
        },
        get lastModified() {
            return props.lastModified;
        },
        get formattedLastModified() {
            return formattedLastModified();
        },
        get classes() {
            return classes();
        },
    };

    const hasMeta = () => Boolean(resolvedEdit() || props.lastModified);
    const hasNav = () => Boolean(neighbour().previous || neighbour().next);

    const renderEditLink = (): JSX.Element => {
        const source = resolvedEdit();
        if (!source) return null;
        const label = source.label ?? "Edit this page";
        if (props.slots?.editLink) {
            return props.slots.editLink(
                extendFooterSlotData(slotData, { href: source.url, label }),
            );
        }
        return (
            <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                class={classes().metaLink}
            >
                <LucideIcon icon={SquarePen} size={14} />
                {label}
            </a>
        );
    };

    const renderLastModified = (): JSX.Element => {
        const dateTime = props.lastModified;
        if (!dateTime) return null;
        const formatted = formattedLastModified() ?? dateTime;
        if (props.slots?.lastModified) {
            return props.slots.lastModified(
                extendFooterSlotData(slotData, { dateTime, formatted }),
            );
        }
        return <time datetime={dateTime}>Last updated {formatted}</time>;
    };

    const renderPrevious = (): JSX.Element => {
        const prev = neighbour().previous;
        if (!prev) return null;
        if (props.slots?.previous) {
            return props.slots.previous(
                extendFooterSlotData(slotData, {
                    direction: "previous" as const,
                    item: prev,
                }),
            );
        }
        return (
            <DocsFooterCard
                direction="previous"
                item={prev}
                classes={classes()}
            />
        );
    };

    const renderNext = (): JSX.Element => {
        const next = neighbour().next;
        if (!next) return null;
        if (props.slots?.next) {
            return props.slots.next(
                extendFooterSlotData(slotData, {
                    direction: "next" as const,
                    item: next,
                }),
            );
        }
        return (
            <DocsFooterCard direction="next" item={next} classes={classes()} />
        );
    };

    return (
        <Show
            when={
                hasMeta() ||
                hasNav() ||
                Boolean(props.slots?.meta) ||
                Boolean(props.slots?.pagination)
            }
        >
            <footer>
                {props.slots?.meta ? (
                    props.slots.meta(slotData)
                ) : (
                    <Show when={hasMeta()}>
                        <DocsFooterMeta
                            editSource={resolvedEdit()}
                            lastModified={props.lastModified}
                            formattedLastModified={formattedLastModified()}
                            classes={classes()}
                            editLink={renderEditLink()}
                            lastModifiedNode={renderLastModified()}
                        />
                    </Show>
                )}

                {props.slots?.pagination ? (
                    props.slots.pagination(slotData)
                ) : (
                    <Show when={hasNav()}>
                        <DocsFooterPagination
                            previous={neighbour().previous}
                            next={neighbour().next}
                            classes={classes()}
                            previousNode={renderPrevious()}
                            nextNode={renderNext()}
                        />
                    </Show>
                )}
            </footer>
        </Show>
    );
}
