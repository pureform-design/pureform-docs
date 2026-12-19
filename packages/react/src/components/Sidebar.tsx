"use client";

import { getSidebarTabs, isActiveUrl } from "@pureform-docs/core";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { PageTreeView } from "./PageTree.js";

const SIDEBAR_SLOTS = {
    root: "pf-docs-sidebar",
    tabs: "pf-docs-sidebar-tabs",
    tab: "pf-docs-sidebar-tab",
} as const;

export interface SidebarProps {
    readonly header?: ReactNode;
    readonly footer?: ReactNode;
}

export function SidebarNav(props: SidebarProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const tabs = useMemo(() => getSidebarTabs(ctx.tree), [ctx.tree]);
    const Link = ctx.adapter.Link;

    return (
        <>
            {props.header ?? null}
            {tabs.length > 0 ? (
                <div
                    role="tablist"
                    aria-label="Documentation sections"
                    className={slots.tabs}
                >
                    {tabs.map((tab) => {
                        const active = isActiveUrl(pathname, tab.url, true);
                        return (
                            <Link
                                key={tab.url}
                                href={tab.url}
                                className={slots.tab}
                                aria-current={active ? "location" : undefined}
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
        </>
    );
}

/**
 * Documentation navigation sidebar with optional root-folder tab switcher.
 */
export function Sidebar(props: SidebarProps): ReactNode {
    const slots = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);

    return (
        <aside aria-label="Documentation sidebar" className={slots.root}>
            <SidebarNav header={props.header} footer={props.footer} />
        </aside>
    );
}
