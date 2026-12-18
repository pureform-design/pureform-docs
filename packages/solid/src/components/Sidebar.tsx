import { getSidebarTabs, normalizeUrl } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { PageTree } from "./PageTree.js";

export interface SidebarProps {
    readonly class?: string | undefined;
}

export function Sidebar(props: SidebarProps): JSX.Element {
    const ctx = useDocsContext();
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
        <aside
            aria-label="Documentation navigation"
            class={
                props.class
                    ? `pf-docs-sidebar ${props.class}`
                    : "pf-docs-sidebar"
            }
        >
            <Show when={tabs().length > 1}>
                <div
                    role="tablist"
                    aria-label="Documentation sections"
                    class="pf-docs-sidebar-tabs"
                >
                    <For each={tabs()}>
                        {(tab) => {
                            const isSelected = () =>
                                activeTab()?.title === tab.title;
                            return (
                                <Link
                                    href={tab.url}
                                    class="pf-docs-sidebar-tab"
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
        </aside>
    );
}
