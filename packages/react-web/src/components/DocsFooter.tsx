"use client";

import {
    findNeighbour,
    type PageTreeItem,
    type ResolvedEditSource,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Card } from "@pureform/react-web/card";
import { Text } from "@pureform/react-web/text";
import { ArrowLeft, ArrowRight, SquarePen } from "lucide";
import { useMemo, type ReactNode } from "react";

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
    readonly meta?: ((props: DocsFooterSlotData) => ReactNode) | undefined;
    readonly editLink?:
        | ((props: DocsFooterEditLinkSlotProps) => ReactNode)
        | undefined;
    readonly lastModified?:
        | ((props: DocsFooterLastModifiedSlotProps) => ReactNode)
        | undefined;
    readonly pagination?:
        | ((props: DocsFooterSlotData) => ReactNode)
        | undefined;
    readonly previous?:
        | ((props: DocsFooterCardSlotProps) => ReactNode)
        | undefined;
    readonly next?: ((props: DocsFooterCardSlotProps) => ReactNode) | undefined;
}

export interface DocsFooterMetaProps {
    readonly editUrl?: string | undefined;
    readonly editLabel?: string | undefined;
    readonly editSource?: string | ResolvedEditSource | undefined;
    readonly lastModified?: string | undefined;
    readonly formattedLastModified?: string | undefined;
    readonly classes?: DocsFooterClassNames | undefined;
    readonly editLink?: ReactNode;
    readonly lastModifiedNode?: ReactNode;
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
    readonly previousNode?: ReactNode;
    readonly nextNode?: ReactNode;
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

export function DocsFooterMeta(props: DocsFooterMetaProps): ReactNode {
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const resolved = props.classes ?? classes;
    const resolvedEdit = normalizeEditSource(
        props.editSource,
        props.editUrl,
        props.editLabel,
    );
    const formatted =
        props.formattedLastModified ??
        (props.lastModified
            ? formatLastModified(props.lastModified)
            : undefined);

    if (
        props.editLink === undefined &&
        props.lastModifiedNode === undefined &&
        !resolvedEdit &&
        !props.lastModified
    ) {
        return null;
    }

    return (
        <div className={resolved.meta}>
            {props.editLink !== undefined ? (
                props.editLink
            ) : resolvedEdit ? (
                <a
                    href={resolvedEdit.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={resolved.metaLink}
                >
                    <LucideIcon icon={SquarePen} size={14} />
                    {resolvedEdit.label ?? "Edit this page"}
                </a>
            ) : null}
            {props.lastModifiedNode !== undefined ? (
                props.lastModifiedNode
            ) : props.lastModified ? (
                <time dateTime={props.lastModified}>
                    Last updated {formatted}
                </time>
            ) : null}
        </div>
    );
}

export function DocsFooterCard(props: DocsFooterCardProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const resolved = props.classes ?? classes;
    const Link = ctx.adapter.Link;
    const isNext = props.direction === "next";

    return (
        <Link
            href={props.item.url}
            prefetch={ctx.prefetch ?? "viewport"}
            className={isNext ? resolved.cardNext : resolved.card}
        >
            <Card.Root variant="outlined" interactive>
                <Text
                    as="span"
                    textStyle="labelSmall"
                    className={resolved.label}
                >
                    {isNext ? "Next" : "Previous"}
                </Text>
                <Text
                    as="span"
                    textStyle="titleSmall"
                    className={isNext ? resolved.titleNext : resolved.title}
                >
                    {!isNext ? <LucideIcon icon={ArrowLeft} size={16} /> : null}
                    {props.item.name}
                    {isNext ? <LucideIcon icon={ArrowRight} size={16} /> : null}
                </Text>
            </Card.Root>
        </Link>
    );
}

export function DocsFooterPagination(
    props: DocsFooterPaginationProps,
): ReactNode {
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const resolved = props.classes ?? classes;

    if (
        props.previousNode === undefined &&
        props.nextNode === undefined &&
        !props.previous &&
        !props.next
    ) {
        return null;
    }

    return (
        <nav aria-label="Page pagination" className={resolved.root}>
            {props.previousNode !== undefined ? (
                props.previousNode
            ) : props.previous ? (
                <DocsFooterCard
                    direction="previous"
                    item={props.previous}
                    classes={resolved}
                />
            ) : null}
            {props.nextNode !== undefined ? (
                props.nextNode
            ) : props.next ? (
                <DocsFooterCard
                    direction="next"
                    item={props.next}
                    classes={resolved}
                />
            ) : null}
        </nav>
    );
}

/**
 * Previous / Next page pagination footer plus optional edit-source and last-modified links.
 */
export function DocsFooter(props: DocsFooterProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const resolvedUrl = props.url ?? pathname;
    const neighbours = useMemo(
        () => findNeighbour(ctx.tree, resolvedUrl),
        [ctx.tree, resolvedUrl],
    );

    const formattedLastModified = props.lastModified
        ? formatLastModified(props.lastModified)
        : undefined;

    const resolvedEdit = normalizeEditSource(
        props.editSource,
        props.editUrl,
        props.editLabel,
    );
    const editLabel = resolvedEdit?.label ?? "Edit this page";

    const slotData: DocsFooterSlotData = {
        url: resolvedUrl,
        previous: neighbours.previous,
        next: neighbours.next,
        editUrl: resolvedEdit?.url,
        editLabel,
        editSource: resolvedEdit,
        lastModified: props.lastModified,
        formattedLastModified,
        classes,
    };

    const hasMeta = Boolean(resolvedEdit || props.lastModified);
    const hasNav = Boolean(neighbours.previous || neighbours.next);

    if (!hasMeta && !hasNav && !props.slots?.meta && !props.slots?.pagination) {
        return null;
    }

    const editLinkNode = resolvedEdit ? (
        props.slots?.editLink ? (
            props.slots.editLink({
                ...slotData,
                href: resolvedEdit.url,
                label: editLabel,
            })
        ) : (
            <a
                href={resolvedEdit.url}
                target="_blank"
                rel="noopener noreferrer"
                className={classes.metaLink}
            >
                <LucideIcon icon={SquarePen} size={14} />
                {editLabel}
            </a>
        )
    ) : null;

    const lastModifiedNode = props.lastModified ? (
        props.slots?.lastModified ? (
            props.slots.lastModified({
                ...slotData,
                dateTime: props.lastModified,
                formatted: formattedLastModified ?? props.lastModified,
            })
        ) : (
            <time dateTime={props.lastModified}>
                Last updated {formattedLastModified}
            </time>
        )
    ) : null;

    const previousNode = neighbours.previous ? (
        props.slots?.previous ? (
            props.slots.previous({
                ...slotData,
                direction: "previous",
                item: neighbours.previous,
            })
        ) : (
            <DocsFooterCard
                direction="previous"
                item={neighbours.previous}
                classes={classes}
            />
        )
    ) : null;

    const nextNode = neighbours.next ? (
        props.slots?.next ? (
            props.slots.next({
                ...slotData,
                direction: "next",
                item: neighbours.next,
            })
        ) : (
            <DocsFooterCard
                direction="next"
                item={neighbours.next}
                classes={classes}
            />
        )
    ) : null;

    return (
        <footer>
            {props.slots?.meta ? (
                props.slots.meta(slotData)
            ) : hasMeta ? (
                <DocsFooterMeta
                    editSource={resolvedEdit}
                    lastModified={props.lastModified}
                    formattedLastModified={formattedLastModified}
                    classes={classes}
                    editLink={editLinkNode}
                    lastModifiedNode={lastModifiedNode}
                />
            ) : null}

            {props.slots?.pagination ? (
                props.slots.pagination(slotData)
            ) : hasNav ? (
                <DocsFooterPagination
                    previous={neighbours.previous}
                    next={neighbours.next}
                    classes={classes}
                    previousNode={previousNode}
                    nextNode={nextNode}
                />
            ) : null}
        </footer>
    );
}
