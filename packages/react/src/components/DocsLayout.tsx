"use client";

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
    const Link = ctx.adapter.Link;

    return (
        <div className="pf-docs-layout">
            <header className="pf-docs-header">
                <div className="pf-docs-header-brand">
                    <Link href="/" className="pf-docs-header-title">
                        {props.title ?? "Documentation"}
                    </Link>
                </div>
                <div className="pf-docs-header-actions">
                    {ctx.searchClient ? (
                        <button
                            type="button"
                            className="pf-docs-search-trigger"
                            onClick={() => ctx.setSearchOpen(true)}
                            aria-label="Open search"
                        >
                            Search ⌘K
                        </button>
                    ) : null}
                    <LocaleSelect />
                    <ThemeToggle />
                    {props.navExtra ?? null}
                </div>
            </header>
            <div className="pf-docs-body">
                <Sidebar
                    header={props.sidebarHeader}
                    footer={props.sidebarFooter}
                />
                <main className="pf-docs-main">{props.children}</main>
            </div>
            <SearchDialog />
        </div>
    );
}
