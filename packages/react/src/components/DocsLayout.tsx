"use client";

import { useMdxTokens } from "@pureform-mdx/react";
import type { ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { LocaleSelect, ThemeToggle } from "./Controls.js";
import { SearchDialog } from "./SearchDialog.js";
import { Sidebar } from "./Sidebar.js";

export interface DocsLayoutProps {
    readonly title?: ReactNode;
    readonly navExtra?: ReactNode;
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
    readonly children?: ReactNode;
}

/**
 * Full documentation shell: top navbar, search trigger, sidebar, search modal, and main slot.
 */
export function DocsLayout(props: DocsLayoutProps): ReactNode {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const Link = ctx.adapter.Link;

    return (
        <div
            style={{
                minHeight: "100vh",
                display: "flex",
                flexDirection: "column",
                background: tokens.surface,
                color: tokens.onSurface,
            }}
        >
            <header
                style={{
                    height: "3.5rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 1.25rem",
                    borderBottom: `1px solid ${tokens.outlineVariant}`,
                    background: tokens.surface,
                    position: "sticky",
                    top: 0,
                    zIndex: 20,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.75rem",
                    }}
                >
                    <Link
                        href="/"
                        style={{
                            fontWeight: 700,
                            fontSize: "1rem",
                            color: tokens.onSurface,
                            textDecoration: "none",
                        }}
                    >
                        {props.title ?? "Documentation"}
                    </Link>
                </div>
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                    }}
                >
                    {ctx.searchClient ? (
                        <button
                            type="button"
                            onClick={() => ctx.setSearchOpen(true)}
                            aria-label="Open search"
                            style={{
                                background: tokens.surfaceContainerLow,
                                border: `1px solid ${tokens.outlineVariant}`,
                                borderRadius: "0.375rem",
                                color: tokens.onSurfaceVariant,
                                padding: "0.375rem 0.75rem",
                                fontSize: "0.8125rem",
                                cursor: "pointer",
                            }}
                        >
                            Search ⌘K
                        </button>
                    ) : null}
                    <LocaleSelect />
                    <ThemeToggle />
                    {props.navExtra ?? null}
                </div>
            </header>
            <div style={{ display: "flex", flex: 1 }}>
                <Sidebar
                    header={props.sidebarHeader}
                    footer={props.sidebarFooter}
                />
                <main style={{ flex: 1, minWidth: 0 }}>{props.children}</main>
            </div>
            <SearchDialog />
        </div>
    );
}
