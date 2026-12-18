import { getSidebarTabs, normalizeUrl } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { PageTree } from "./PageTree.js";

export interface SidebarProps {
    readonly class?: string | undefined;
}

export function Sidebar(props: SidebarProps): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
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
            class={props.class}
            style={{
                width: "16rem",
                "flex-shrink": 0,
                padding: "1rem 0.75rem",
                "border-right": `1px solid ${tokens().outlineVariant}`,
                "background-color": tokens().surfaceContainerLow,
            }}
        >
            <Show when={tabs().length > 1}>
                <div
                    role="tablist"
                    aria-label="Documentation sections"
                    style={{
                        display: "flex",
                        "flex-wrap": "wrap",
                        gap: "0.375rem",
                        "margin-bottom": "0.75rem",
                        "padding-bottom": "0.75rem",
                        "border-bottom": `1px solid ${tokens().outlineVariant}`,
                    }}
                >
                    <For each={tabs()}>
                        {(tab) => {
                            const isSelected = () =>
                                activeTab()?.title === tab.title;
                            return (
                                <Link
                                    href={tab.url}
                                    aria-current={
                                        isSelected() ? "location" : undefined
                                    }
                                >
                                    <span
                                        style={{
                                            display: "inline-flex",
                                            "align-items": "center",
                                            gap: "0.375rem",
                                            padding: "0.25rem 0.5rem",
                                            "border-radius": "0.375rem",
                                            "font-size": "0.8125rem",
                                            "font-weight": isSelected()
                                                ? "600"
                                                : "400",
                                            color: isSelected()
                                                ? tokens().primary
                                                : tokens().onSurfaceVariant,
                                            "background-color": isSelected()
                                                ? tokens().surfaceContainerHigh
                                                : "transparent",
                                        }}
                                    >
                                        {tab.title}
                                    </span>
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
