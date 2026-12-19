import { getSidebarTabs, normalizeUrl } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { PageTree } from "./PageTree.js";

const SIDEBAR_SLOTS = {
    root: "pf-docs-sidebar",
    tabs: "pf-docs-sidebar-tabs",
    tab: "pf-docs-sidebar-tab",
} as const;

export interface SidebarProps {
    readonly class?: string | undefined;
}

export function SidebarNav(): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const tabs = createMemo(() => getSidebarTabs(ctx.tree()));
    const activeTab = createMemo(() => {
        const current = normalizeUrl(pathname());
        return tabs().find((tab) => tab.urls.has(current));
    });

    const activeNodes = createMemo(() => {
        const tab = activeTab();
        if (tab && tabs().length > 1) {
            return tab.tree.children;
        }
        return ctx.tree().children;
    });

    return (
        <>
            <Show when={tabs().length > 1}>
                <div
                    role="tablist"
                    aria-label="Documentation sections"
                    class={slots().tabs}
                >
                    <For each={tabs()}>
                        {(tab) => {
                            const isSelected = () =>
                                activeTab()?.title === tab.title;
                            return (
                                <Link
                                    href={tab.url}
                                    class={slots().tab}
                                    aria-current={
                                        isSelected() ? "location" : undefined
                                    }
                                >
                                    {tab.title}
                                </Link>
                            );
                        }}
                    </For>
                </div>
            </Show>

            <nav>
                <PageTree nodes={activeNodes()} />
            </nav>
        </>
    );
}

export function Sidebar(props: SidebarProps): JSX.Element {
    const slots = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);

    return (
        <aside
            aria-label="Documentation navigation"
            class={
                props.class ? `${slots().root} ${props.class}` : slots().root
            }
        >
            <SidebarNav />
        </aside>
    );
}
