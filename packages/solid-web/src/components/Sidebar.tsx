import {
    getSidebarTabs,
    normalizeUrl,
    type PageTreeNode,
    type PageTreeRoot,
    type SidebarTab,
} from "@pureform-docs/core";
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
    readonly header?: ((props: SidebarSlotData) => JSX.Element) | undefined;
    readonly tabs?: ((props: SidebarSlotData) => JSX.Element) | undefined;
    readonly tab?: ((props: SidebarTabSlotProps) => JSX.Element) | undefined;
    readonly nav?: ((props: SidebarSlotData) => JSX.Element) | undefined;
    readonly footer?: ((props: SidebarSlotData) => JSX.Element) | undefined;
}

export interface SidebarTabsProps {
    readonly tabs: readonly SidebarTab[];
    readonly activeTab?: SidebarTab | undefined;
    readonly classes?: SidebarClassNames | undefined;
    readonly renderTab?:
        | ((tab: SidebarTab, active: boolean) => JSX.Element)
        | undefined;
}

export interface SidebarProps {
    readonly class?: string | undefined;
    readonly header?: JSX.Element;
    readonly footer?: JSX.Element;
    readonly slots?: SidebarSlots | undefined;
}

function extendSidebarSlotData<T extends object>(
    base: SidebarSlotData,
    extra: T,
): SidebarSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as SidebarSlotData & T;
}

export function SidebarTabs(props: SidebarTabsProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);
    const resolved = () => props.classes ?? classes();
    const Link = ctx.adapter.Link;

    return (
        <Show when={props.tabs.length > 1}>
            <div
                role="tablist"
                aria-label="Documentation sections"
                class={resolved().tabs}
            >
                <For each={props.tabs}>
                    {(tab) => {
                        const isSelected = () =>
                            props.activeTab?.title === tab.title;
                        return (
                            <Show
                                when={props.renderTab}
                                fallback={
                                    <Link
                                        href={tab.url}
                                        class={resolved().tab}
                                        aria-current={
                                            isSelected()
                                                ? "location"
                                                : undefined
                                        }
                                    >
                                        {tab.title}
                                    </Link>
                                }
                            >
                                {(renderTab) => renderTab()(tab, isSelected())}
                            </Show>
                        );
                    }}
                </For>
            </div>
        </Show>
    );
}

export function SidebarNav(props: SidebarProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsSidebar", SIDEBAR_SLOTS);
    const pathname = ctx.adapter.usePathname();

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

    const slotData: SidebarSlotData = {
        get tabs() {
            return tabs();
        },
        get activeTab() {
            return activeTab();
        },
        get activeNodes() {
            return activeNodes();
        },
        get pathname() {
            return pathname();
        },
        get tree() {
            return ctx.tree();
        },
        get classes() {
            return classes();
        },
    };

    return (
        <>
            {props.slots?.header ? props.slots.header(slotData) : props.header}

            {props.slots?.tabs ? (
                props.slots.tabs(slotData)
            ) : (
                <SidebarTabs
                    tabs={tabs()}
                    activeTab={activeTab()}
                    classes={classes()}
                    renderTab={
                        props.slots?.tab
                            ? (tab, active) =>
                                  props.slots!.tab!(
                                      extendSidebarSlotData(slotData, {
                                          tab,
                                          active,
                                      }),
                                  )
                            : undefined
                    }
                />
            )}

            {props.slots?.nav ? (
                props.slots.nav(slotData)
            ) : (
                <nav>
                    <PageTree nodes={activeNodes()} />
                </nav>
            )}

            {props.slots?.footer ? props.slots.footer(slotData) : props.footer}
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
            <SidebarNav
                header={props.header}
                footer={props.footer}
                slots={props.slots}
            />
        </aside>
    );
}
