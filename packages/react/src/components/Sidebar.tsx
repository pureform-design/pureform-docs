"use client";

import { getSidebarTabs, isActiveUrl } from "@pureform-docs/core";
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
    const pathname = ctx.adapter.usePathname()();
    const tabs = useMemo(() => getSidebarTabs(ctx.tree), [ctx.tree]);
    const Link = ctx.adapter.Link;

    return (
        <aside aria-label="Documentation sidebar" className="pf-docs-sidebar">
            {props.header ?? null}
            {tabs.length > 0 ? (
                <div
                    role="tablist"
                    aria-label="Documentation sections"
                    className="pf-docs-sidebar-tabs"
                >
                    {tabs.map((tab) => {
                        const active = isActiveUrl(pathname, tab.url, true);
                        return (
                            <Link
                                key={tab.url}
                                href={tab.url}
                                className="pf-docs-sidebar-tab"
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
        </aside>
    );
}
