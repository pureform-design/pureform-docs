"use client";

import { findBreadcrumbs } from "@pureform-docs/core";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";

/**
 * Breadcrumb trail derived from the current URL and `PageTree`.
 */
export function Breadcrumbs(): ReactNode {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname()();
    const crumbs = useMemo(
        () => findBreadcrumbs(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    if (crumbs.length === 0) return null;

    return (
        <nav aria-label="Breadcrumb" className="pf-docs-breadcrumbs">
            {crumbs.map((crumb, idx) => (
                <span
                    key={`${crumb.name}-${idx}`}
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.375rem",
                    }}
                >
                    {idx > 0 ? <span aria-hidden="true">/</span> : null}
                    {crumb.url && idx < crumbs.length - 1 ? (
                        <Link href={crumb.url}>{crumb.name}</Link>
                    ) : (
                        <span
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
