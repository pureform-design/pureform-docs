"use client";

import type { ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { LocaleSelect, ThemeToggle } from "./Controls.js";
import { SearchDialog } from "./SearchDialog.js";
import { Sidebar } from "./Sidebar.js";

const LAYOUT_SLOTS = {
    root: "pf-docs-layout",
    header: "pf-docs-header",
    headerBrand: "pf-docs-header-brand",
    headerTitle: "pf-docs-header-title",
    headerActions: "pf-docs-header-actions",
    searchTrigger: "pf-docs-search-trigger",
    body: "pf-docs-body",
    main: "pf-docs-main",
} as const;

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
    const slots = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const Link = ctx.adapter.Link;

    return (
        <div className={slots.root}>
            <header className={slots.header}>
                <div className={slots.headerBrand}>
                    <Link href="/" className={slots.headerTitle}>
                        {props.title ?? "Documentation"}
                    </Link>
                </div>
                <div className={slots.headerActions}>
                    {ctx.searchClient ? (
                        <button
                            type="button"
                            className={slots.searchTrigger}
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
            <div className={slots.body}>
                <Sidebar
                    header={props.sidebarHeader}
                    footer={props.sidebarFooter}
                />
                <main className={slots.main}>{props.children}</main>
            </div>
            <SearchDialog />
        </div>
    );
}
