"use client";

import type { CommandAction } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { AppBar } from "@pureform/react/app-bar";
import { Button } from "@pureform/react/button";
import { IconButton } from "@pureform/react/icon-button";
import { SideSheet } from "@pureform/react/side-sheet";
import { Menu, Search, Sparkles } from "lucide";
import { useEffect, useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { AskAiSheet } from "./AskAiSheet.js";
import { LocaleSelect, ThemeToggle, VersionSelect } from "./Controls.js";
import { SearchDialog } from "./SearchDialog.js";
import { Sidebar, SidebarNav } from "./Sidebar.js";

const LAYOUT_SLOTS = {
    root: "pf-docs-layout",
    header: "pf-docs-header",
    headerBrand: "pf-docs-header-brand",
    headerTitle: "pf-docs-header-title",
    headerActions: "pf-docs-header-actions",
    menuTrigger: "pf-docs-menu-trigger",
    searchTrigger: "pf-docs-search-trigger",
    searchIconTrigger: "pf-docs-search-icon-trigger",
    aiTrigger: "pf-docs-ai-trigger",
    aiIconTrigger: "pf-docs-ai-icon-trigger",
    body: "pf-docs-body",
    main: "pf-docs-main",
} as const;

export interface DocsLayoutProps {
    readonly title?: ReactNode;
    readonly homeUrl?: string | undefined;
    readonly navExtra?: ReactNode;
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
    readonly commandActions?: readonly CommandAction[] | undefined;
    readonly children?: ReactNode;
}

/**
 * Full documentation shell: top navbar, search trigger, sidebar, search modal, and main slot.
 */
export function DocsLayout(props: DocsLayoutProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const Link = ctx.adapter.Link;
    const pathname = ctx.adapter.usePathname()();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    useEffect(() => {
        setSidebarOpen(false);
    }, [pathname]);

    return (
        <div className={slots.root}>
            <AppBar.Root className={slots.header}>
                <AppBar.Leading className={slots.menuTrigger}>
                    <IconButton
                        variant="standard"
                        icon={<LucideIcon icon={Menu} />}
                        aria-label="Toggle navigation menu"
                        aria-expanded={sidebarOpen}
                        onClick={() => setSidebarOpen((open) => !open)}
                    />
                </AppBar.Leading>
                <AppBar.Content className={slots.headerBrand}>
                    <AppBar.Headline>
                        <Link
                            href={props.homeUrl ?? "/"}
                            className={slots.headerTitle}
                        >
                            {props.title ?? "Documentation"}
                        </Link>
                    </AppBar.Headline>
                </AppBar.Content>
                <AppBar.Trailing className={slots.headerActions}>
                    {ctx.searchClient ? (
                        <>
                            <span className={slots.searchIconTrigger}>
                                <IconButton
                                    variant="standard"
                                    icon={<LucideIcon icon={Search} />}
                                    onClick={() => ctx.setSearchOpen(true)}
                                    aria-label="Search"
                                />
                            </span>
                            <span className={slots.searchTrigger}>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    icon={<LucideIcon icon={Search} />}
                                    label="Search ⌘K"
                                    onClick={() => ctx.setSearchOpen(true)}
                                    aria-label="Open search"
                                />
                            </span>
                        </>
                    ) : null}
                    {ctx.aiClient ? (
                        <>
                            <span className={slots.aiIconTrigger}>
                                <IconButton
                                    variant="standard"
                                    icon={<LucideIcon icon={Sparkles} />}
                                    onClick={() => ctx.setAiOpen(true)}
                                    aria-label="Ask AI"
                                />
                            </span>
                            <span className={slots.aiTrigger}>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    icon={<LucideIcon icon={Sparkles} />}
                                    label="Ask AI"
                                    onClick={() => ctx.setAiOpen(true)}
                                    aria-label="Open Ask Docs AI"
                                />
                            </span>
                        </>
                    ) : null}
                    <VersionSelect />
                    <LocaleSelect />
                    <ThemeToggle />
                    {props.navExtra ?? null}
                </AppBar.Trailing>
            </AppBar.Root>
            <SideSheet
                side="start"
                open={sidebarOpen}
                onOpenChange={(details) => setSidebarOpen(details.open)}
                headline={props.title ?? "Documentation"}
                closeLabel="Close navigation"
                body={
                    <SidebarNav
                        header={props.sidebarHeader}
                        footer={props.sidebarFooter}
                    />
                }
            />
            <div className={slots.body}>
                <Sidebar
                    header={props.sidebarHeader}
                    footer={props.sidebarFooter}
                />
                <main className={slots.main}>{props.children}</main>
            </div>
            <SearchDialog actions={props.commandActions} />
            <AskAiSheet />
        </div>
    );
}
