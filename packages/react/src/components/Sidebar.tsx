"use client";

import {
    getSidebarTabs,
    isActiveUrl,
    normalizeUrl,
    type PageTreeNode,
    type PageTreeRoot,
    type SidebarTab,
} from "@pureform-docs/core";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { PageTreeView } from "./PageTree.js";

const SIDEBAR_SLOTS = {
    root: "pf-docs-sidebar",
    tabs: "pf-docs-sidebar-tabs",
    tab: "pf-docs-sidebar-tab",
} as const;

export interface SidebarClassNames {
    readonly root: string;
    readonly tabs: string;
    readonly tab: string;
}

export interface SidebarSlotData {
    readonly tabs: readonly SidebarTab[];
    readonly activeTab: SidebarTab | undefined;
    readonly activeNodes: readonly PageTreeNode[];
    readonly pathname: string;
    readonly tree: PageTreeRoot;
    readonly classes: SidebarClassNames;
}

export interface SidebarTabSlotProps extends SidebarSlotData {
    readonly tab: SidebarTab;
    readonly active: boolean;
}

export interface SidebarSlots {
    readonly header?: ((props: SidebarSlotData) => ReactNode) | undefined;
    readonly tabs?: ((props: SidebarSlotData) => ReactNode) | undefined;
    readonly tab?: ((props: SidebarTabSlotProps) => ReactNode) | undefined;
    readonly nav?: ((props: SidebarSlotData) => ReactNode) | undefined;
    readonly footer?: ((props: SidebarSlotData) => ReactNode) | undefined;
}

export interface SidebarTabsProps {
    readonly tabs: readonly SidebarTab[];
    readonly activeTab?: SidebarTab | undefined;
    readonly pathname?: string | undefined;
    readonly classes?: SidebarClassNames | undefined;
    readonly renderTab?:
        | ((tab: SidebarTab, active: boolean) => ReactNode)
        | undefined;
}

export interface SidebarProps {
    readonly className?: string | undefined;
    readonly header?: ReactNode;
    readonly footer?: ReactNode;
    readonly slots?: SidebarSlots | undefined;
}

export function SidebarTabs(props: SidebarTabsProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);
    const resolved = props.classes ?? classes;
    const pathname = props.pathname ?? ctx.adapter.usePathname()();
    const Link = ctx.adapter.Link;

    if (props.tabs.length === 0) return null;

    return (
        <div
            role="tablist"
            aria-label="Documentation sections"
            className={resolved.tabs}
        >
            {props.tabs.map((tab) => {
                const active = props.activeTab
                    ? props.activeTab.title === tab.title
                    : isActiveUrl(pathname, tab.url, true);
                if (props.renderTab) {
                    return props.renderTab(tab, active);
                }
                return (
                    <Link
                        key={tab.url}
                        href={tab.url}
                        className={resolved.tab}
                        aria-current={active ? "location" : undefined}
                    >
                        {tab.title}
                    </Link>
                );
            })}
        </div>
    );
}

export function SidebarNav(props: SidebarProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const tabs = useMemo(() => getSidebarTabs(ctx.tree), [ctx.tree]);
    const activeTab = useMemo(() => {
        const current = normalizeUrl(pathname);
        return tabs.find((tab) => tab.urls.has(current));
    }, [tabs, pathname]);
    const activeNodes =
        activeTab && tabs.length > 1
            ? activeTab.tree.children
            : ctx.tree.children;

    const slotData: SidebarSlotData = {
        tabs,
        activeTab,
        activeNodes,
        pathname,
        tree: ctx.tree,
        classes,
    };

    return (
        <>
            {props.slots?.header
                ? props.slots.header(slotData)
                : (props.header ?? null)}

            {props.slots?.tabs ? (
                props.slots.tabs(slotData)
            ) : (
                <SidebarTabs
                    tabs={tabs}
                    activeTab={activeTab}
                    pathname={pathname}
                    classes={classes}
                    renderTab={
                        props.slots?.tab
                            ? (tab, active) =>
                                  props.slots!.tab!({
                                      ...slotData,
                                      tab,
                                      active,
                                  })
                            : undefined
                    }
                />
            )}

            {props.slots?.nav ? (
                props.slots.nav(slotData)
            ) : (
                <nav style={{ flex: 1, overflowY: "auto" }}>
                    <PageTreeView nodes={activeNodes} />
                </nav>
            )}

            {props.slots?.footer
                ? props.slots.footer(slotData)
                : (props.footer ?? null)}
        </>
    );
}

/**
 * Documentation navigation sidebar with optional root-folder tab switcher.
 */
export function Sidebar(props: SidebarProps): ReactNode {
    const slots = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);

    return (
        <aside
            aria-label="Documentation sidebar"
            className={
                props.className
                    ? `${slots.root} ${props.className}`
                    : slots.root
            }
        >
            <SidebarNav
                header={props.header}
                footer={props.footer}
                slots={props.slots}
            />
        </aside>
    );
}
