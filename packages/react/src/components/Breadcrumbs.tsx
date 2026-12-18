"use client";

import { findBreadcrumbs } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";

/**
 * Breadcrumb trail derived from the current URL and `PageTree`.
 */
export function Breadcrumbs(): ReactNode {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname()();
    const crumbs = useMemo(
        () => findBreadcrumbs(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    if (crumbs.length === 0) return null;

    return (
        <nav
            aria-label="Breadcrumb"
            style={{
                display: "flex",
                alignItems: "center",
                gap: "0.375rem",
                fontSize: "0.8125rem",
                color: tokens.onSurfaceVariant,
                marginBottom: "0.75rem",
            }}
        >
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
                        <Link
                            href={crumb.url}
                            style={{
                                color: "inherit",
                                textDecoration: "none",
                            }}
                        >
                            {crumb.name}
                        </Link>
                    ) : (
                        <span
                            style={{
                                color:
                                    idx === crumbs.length - 1
                                        ? tokens.onSurface
                                        : "inherit",
                                fontWeight:
                                    idx === crumbs.length - 1 ? 500 : 400,
                            }}
                        >
                            {crumb.name}
                        </span>
                    )}
                </span>
            ))}
        </nav>
    );
}
