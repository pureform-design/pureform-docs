"use client";

import { getSidebarTabs, isActiveUrl } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { PageTreeView } from "./PageTree.js";

export interface SidebarProps {
    readonly header?: ReactNode;
    readonly footer?: ReactNode;
}

/**
 * Documentation navigation sidebar with optional root-folder tab switcher.
 */
export function Sidebar(props: SidebarProps): ReactNode {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname()();
    const tabs = useMemo(() => getSidebarTabs(ctx.tree), [ctx.tree]);
    const Link = ctx.adapter.Link;

    return (
        <aside
            aria-label="Documentation sidebar"
            style={{
                width: "16rem",
                flexShrink: 0,
                borderRight: `1px solid ${tokens.outlineVariant}`,
                background: tokens.surfaceContainerLow,
                padding: "1rem 0.75rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
            }}
        >
            {props.header ?? null}
            {tabs.length > 0 ? (
                <div
                    role="tablist"
                    aria-label="Documentation sections"
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.375rem",
                        paddingBottom: "0.5rem",
                        borderBottom: `1px solid ${tokens.outlineVariant}`,
                    }}
                >
                    {tabs.map((tab) => {
                        const active = isActiveUrl(pathname, tab.url, true);
                        return (
                            <Link
                                key={tab.url}
                                href={tab.url}
                                style={{
                                    padding: "0.25rem 0.5rem",
                                    borderRadius: "0.375rem",
                                    fontSize: "0.8125rem",
                                    fontWeight: active ? 600 : 500,
                                    color: active
                                        ? tokens.primary
                                        : tokens.onSurfaceVariant,
                                    background: active
                                        ? tokens.surfaceContainerHigh
                                        : "transparent",
                                    textDecoration: "none",
                                }}
                            >
                                {tab.title}
                            </Link>
                        );
                    })}
                </div>
            ) : null}
            <nav style={{ flex: 1, overflowY: "auto" }}>
                <PageTreeView nodes={ctx.tree.children} />
            </nav>
            {props.footer ?? null}
        </aside>
    );
}
