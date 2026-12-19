"use client";

import { findBreadcrumbs } from "@pureform-docs/core";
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

/**
 * Breadcrumb trail derived from the current URL and `PageTree`.
 */
export function Breadcrumbs(): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const crumbs = useMemo(
        () => findBreadcrumbs(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    if (crumbs.length === 0) return null;

    return (
        <nav aria-label="Breadcrumb" className={slots.root}>
            {crumbs.map((crumb, idx) => (
                <span
                    key={`${crumb.name}-${idx}`}
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.375rem",
                    }}
                >
                    {idx > 0 ? (
                        <span aria-hidden="true" className={slots.separator}>
                            <LucideIcon icon={ChevronRight} size={14} />
                        </span>
                    ) : null}
                    {crumb.url && idx < crumbs.length - 1 ? (
                        <Link href={crumb.url} className={slots.link}>
                            {crumb.name}
                        </Link>
                    ) : (
                        <span
                            className={slots.current}
                            data-current={
                                idx === crumbs.length - 1 ? "true" : undefined
                            }
                        >
                            {crumb.name}
                        </span>
                    )}
                </span>
            ))}
        </nav>
    );
}
