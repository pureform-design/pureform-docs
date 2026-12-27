"use client";

import { findBreadcrumbs, type BreadcrumbItem } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { ChevronRight } from "lucide";
import { useMemo, type ReactNode } from "react";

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
        | ((props: BreadcrumbsItemSlotProps) => ReactNode)
        | undefined;
    readonly separator?:
        | ((props: BreadcrumbsSeparatorSlotProps) => ReactNode)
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

export function BreadcrumbsSeparator(
    props: BreadcrumbsSeparatorProps,
): ReactNode {
    const classes = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);

    return (
        <span
            aria-hidden="true"
            className={(props.classes ?? classes).separator}
        >
            <LucideIcon icon={ChevronRight} size={14} />
        </span>
    );
}

export function BreadcrumbsItem(props: BreadcrumbsItemProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);
    const resolved = props.classes ?? classes;
    const Link = ctx.adapter.Link;

    if (props.item.url && !props.isLast) {
        return (
            <Link href={props.item.url} className={resolved.link}>
                {props.item.name}
            </Link>
        );
    }

    return (
        <span
            className={resolved.current}
            data-current={props.isLast ? "true" : undefined}
        >
            {props.item.name}
        </span>
    );
}

/**
 * Breadcrumb trail derived from the current URL and `PageTree`.
 */
export function Breadcrumbs(props: BreadcrumbsProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const resolvedUrl = props.url ?? pathname;
    const crumbs = useMemo(
        () => findBreadcrumbs(ctx.tree, resolvedUrl),
        [ctx.tree, resolvedUrl],
    );

    if (crumbs.length <= 1) return null;

    const slotData: BreadcrumbsSlotData = {
        items: crumbs,
        url: resolvedUrl,
        classes,
    };

    return (
        <nav aria-label="Breadcrumb" className={classes.root}>
            {crumbs.map((crumb, idx) => {
                const isLast = idx === crumbs.length - 1;
                return (
                    <span
                        key={`${crumb.name}-${idx}`}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.375rem",
                        }}
                    >
                        {idx > 0 ? (
                            props.slots?.separator ? (
                                props.slots.separator({
                                    ...slotData,
                                    index: idx,
                                })
                            ) : (
                                <BreadcrumbsSeparator classes={classes} />
                            )
                        ) : null}
                        {props.slots?.item ? (
                            props.slots.item({
                                ...slotData,
                                item: crumb,
                                index: idx,
                                isLast,
                            })
                        ) : (
                            <BreadcrumbsItem
                                item={crumb}
                                isLast={isLast}
                                classes={classes}
                            />
                        )}
                    </span>
                );
            })}
        </nav>
    );
}
