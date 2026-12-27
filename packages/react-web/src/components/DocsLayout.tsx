"use client";

import type { CommandAction, PageTreeRoot } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { AppBar } from "@pureform/react-web/app-bar";
import { Button } from "@pureform/react-web/button";
import { IconButton } from "@pureform/react-web/icon-button";
import { SideSheet } from "@pureform/react-web/side-sheet";
import { Menu, Search, Sparkles } from "lucide";
import { useCallback, useEffect, type ReactNode } from "react";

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

export interface DocsLayoutClassNames {
    readonly root: string;
    readonly header: string;
    readonly headerBrand: string;
    readonly headerTitle: string;
    readonly headerActions: string;
    readonly menuTrigger: string;
    readonly searchTrigger: string;
    readonly searchIconTrigger: string;
    readonly aiTrigger: string;
    readonly aiIconTrigger: string;
    readonly body: string;
    readonly main: string;
}

export interface DocsLayoutSlotData {
    readonly title: ReactNode;
    readonly homeUrl: string;
    readonly pathname: string;
    readonly tree: PageTreeRoot;
    readonly sidebarOpen: boolean;
    readonly setSidebarOpen: (open: boolean) => void;
    readonly toggleSidebar: () => void;
    readonly hasSearch: boolean;
    readonly searchOpen: boolean;
    readonly setSearchOpen: (open: boolean) => void;
    readonly hasAi: boolean;
    readonly aiOpen: boolean;
    readonly setAiOpen: (open: boolean) => void;
    readonly classes: DocsLayoutClassNames;
}

type PartialSlotData = {
    readonly [K in keyof DocsLayoutSlotData]?:
        | DocsLayoutSlotData[K]
        | undefined;
};

export interface DocsLayoutMenuTriggerSlotProps extends DocsLayoutSlotData {}
export interface DocsLayoutBrandSlotProps extends DocsLayoutSlotData {}
export interface DocsLayoutSearchTriggerSlotProps extends DocsLayoutSlotData {}
export interface DocsLayoutAiTriggerSlotProps extends DocsLayoutSlotData {}

export interface DocsLayoutHeaderActionsSlotProps extends DocsLayoutSlotData {
    readonly headerExtra?: ReactNode;
    readonly searchTrigger: ReactNode;
    readonly aiTrigger: ReactNode;
}

export interface DocsLayoutHeaderSlotProps extends DocsLayoutSlotData {
    readonly menuTrigger: ReactNode;
    readonly brand: ReactNode;
    readonly actions: ReactNode;
    readonly headerExtra?: ReactNode;
}

export interface DocsLayoutMobileSidebarSlotProps extends DocsLayoutSlotData {
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
}

export interface DocsLayoutSidebarSlotProps extends DocsLayoutSlotData {
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
}

export interface DocsLayoutMainSlotProps extends DocsLayoutSlotData {
    readonly children?: ReactNode;
}

export interface DocsLayoutSearchDialogSlotProps extends DocsLayoutSlotData {
    readonly commandActions?: readonly CommandAction[] | undefined;
}

export interface DocsLayoutAiSheetSlotProps extends DocsLayoutSlotData {}

export interface DocsLayoutMenuTriggerProps extends PartialSlotData {}
export interface DocsLayoutBrandProps extends PartialSlotData {}
export interface DocsLayoutSearchTriggerProps extends PartialSlotData {}
export interface DocsLayoutAiTriggerProps extends PartialSlotData {}

export interface DocsLayoutHeaderActionsProps extends PartialSlotData {
    readonly headerExtra?: ReactNode;
    readonly searchTrigger?: ReactNode;
    readonly aiTrigger?: ReactNode;
}

export interface DocsLayoutHeaderProps extends PartialSlotData {
    readonly menuTrigger?: ReactNode;
    readonly brand?: ReactNode;
    readonly actions?: ReactNode;
    readonly headerExtra?: ReactNode;
}

export interface DocsLayoutMobileSidebarProps extends PartialSlotData {
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
}

export interface DocsLayoutSidebarProps extends PartialSlotData {
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
}

export interface DocsLayoutMainProps extends PartialSlotData {
    readonly children?: ReactNode;
}

export interface DocsLayoutSlots {
    readonly header?:
        | ((props: DocsLayoutHeaderSlotProps) => ReactNode)
        | undefined;
    readonly menuTrigger?:
        | ((props: DocsLayoutMenuTriggerSlotProps) => ReactNode)
        | undefined;
    readonly brand?:
        | ((props: DocsLayoutBrandSlotProps) => ReactNode)
        | undefined;
    readonly searchTrigger?:
        | ((props: DocsLayoutSearchTriggerSlotProps) => ReactNode)
        | undefined;
    readonly aiTrigger?:
        | ((props: DocsLayoutAiTriggerSlotProps) => ReactNode)
        | undefined;
    readonly headerActions?:
        | ((props: DocsLayoutHeaderActionsSlotProps) => ReactNode)
        | undefined;
    readonly mobileSidebar?:
        | ((props: DocsLayoutMobileSidebarSlotProps) => ReactNode)
        | undefined;
    readonly sidebar?:
        | ((props: DocsLayoutSidebarSlotProps) => ReactNode)
        | undefined;
    readonly sidebarHeader?:
        | ((props: DocsLayoutSlotData) => ReactNode)
        | undefined;
    readonly sidebarFooter?:
        | ((props: DocsLayoutSlotData) => ReactNode)
        | undefined;
    readonly main?: ((props: DocsLayoutMainSlotProps) => ReactNode) | undefined;
    readonly searchDialog?:
        | ((props: DocsLayoutSearchDialogSlotProps) => ReactNode)
        | undefined;
    readonly aiSheet?:
        | ((props: DocsLayoutAiSheetSlotProps) => ReactNode)
        | undefined;
}

export interface DocsLayoutProps {
    readonly title?: ReactNode;
    readonly homeUrl?: string | undefined;
    readonly headerExtra?: ReactNode;
    readonly navExtra?: ReactNode;
    readonly sidebarHeader?: ReactNode;
    readonly sidebarFooter?: ReactNode;
    readonly commandActions?: readonly CommandAction[] | undefined;
    readonly slots?: DocsLayoutSlots | undefined;
    readonly children?: ReactNode;
}

export function DocsLayoutMenuTrigger(
    props: DocsLayoutMenuTriggerProps,
): ReactNode {
    const ctx = useDocsContext();
    const isOpen = props.sidebarOpen ?? ctx.sidebarOpen;
    const onToggle = () => {
        if (props.toggleSidebar) {
            props.toggleSidebar();
            return;
        }
        const setOpen = props.setSidebarOpen ?? ctx.setSidebarOpen;
        setOpen(!isOpen);
    };

    return (
        <IconButton
            variant="standard"
            icon={<LucideIcon icon={Menu} />}
            aria-label="Toggle navigation menu"
            aria-expanded={isOpen}
            onClick={onToggle}
        />
    );
}

export function DocsLayoutBrand(props: DocsLayoutBrandProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const Link = ctx.adapter.Link;

    return (
        <Link
            href={props.homeUrl ?? "/"}
            className={(props.classes ?? classes).headerTitle}
        >
            {props.title ?? ctx.tree.name ?? "Documentation"}
        </Link>
    );
}

export function DocsLayoutSearchTrigger(
    props: DocsLayoutSearchTriggerProps,
): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const hasSearch = props.hasSearch ?? Boolean(ctx.searchClient);
    if (!hasSearch) return null;

    const resolvedClasses = props.classes ?? classes;
    const openSearch = () => (props.setSearchOpen ?? ctx.setSearchOpen)(true);

    return (
        <>
            <span className={resolvedClasses.searchIconTrigger}>
                <IconButton
                    variant="standard"
                    icon={<LucideIcon icon={Search} />}
                    onClick={openSearch}
                    aria-label="Search"
                />
            </span>
            <span className={resolvedClasses.searchTrigger}>
                <Button
                    variant="outlined"
                    size="small"
                    icon={<LucideIcon icon={Search} />}
                    label="Search ⌘K"
                    onClick={openSearch}
                    aria-label="Open search"
                />
            </span>
        </>
    );
}

export function DocsLayoutAiTrigger(
    props: DocsLayoutAiTriggerProps,
): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const hasAi = props.hasAi ?? Boolean(ctx.aiClient);
    if (!hasAi) return null;

    const resolvedClasses = props.classes ?? classes;
    const openAi = () => (props.setAiOpen ?? ctx.setAiOpen)(true);

    return (
        <>
            <span className={resolvedClasses.aiIconTrigger}>
                <IconButton
                    variant="standard"
                    icon={<LucideIcon icon={Sparkles} />}
                    onClick={openAi}
                    aria-label="Ask AI"
                />
            </span>
            <span className={resolvedClasses.aiTrigger}>
                <Button
                    variant="outlined"
                    size="small"
                    icon={<LucideIcon icon={Sparkles} />}
                    label="Ask AI"
                    onClick={openAi}
                    aria-label="Open Ask Docs AI"
                />
            </span>
        </>
    );
}

export function DocsLayoutHeaderActions(
    props: DocsLayoutHeaderActionsProps,
): ReactNode {
    return (
        <>
            {props.searchTrigger !== undefined ? (
                props.searchTrigger
            ) : (
                <DocsLayoutSearchTrigger
                    hasSearch={props.hasSearch}
                    setSearchOpen={props.setSearchOpen}
                    classes={props.classes}
                />
            )}
            {props.aiTrigger !== undefined ? (
                props.aiTrigger
            ) : (
                <DocsLayoutAiTrigger
                    hasAi={props.hasAi}
                    setAiOpen={props.setAiOpen}
                    classes={props.classes}
                />
            )}
            <VersionSelect />
            <LocaleSelect />
            <ThemeToggle />
            {props.headerExtra ?? null}
        </>
    );
}

export function DocsLayoutHeader(props: DocsLayoutHeaderProps): ReactNode {
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const resolvedClasses = props.classes ?? classes;

    return (
        <AppBar.Root className={resolvedClasses.header}>
            <AppBar.Leading className={resolvedClasses.menuTrigger}>
                {props.menuTrigger !== undefined ? (
                    props.menuTrigger
                ) : (
                    <DocsLayoutMenuTrigger
                        sidebarOpen={props.sidebarOpen}
                        setSidebarOpen={props.setSidebarOpen}
                        toggleSidebar={props.toggleSidebar}
                    />
                )}
            </AppBar.Leading>
            <AppBar.Content className={resolvedClasses.headerBrand}>
                <AppBar.Headline>
                    {props.brand !== undefined ? (
                        props.brand
                    ) : (
                        <DocsLayoutBrand
                            title={props.title}
                            homeUrl={props.homeUrl}
                            classes={props.classes}
                        />
                    )}
                </AppBar.Headline>
            </AppBar.Content>
            <AppBar.Trailing className={resolvedClasses.headerActions}>
                {props.actions !== undefined ? (
                    props.actions
                ) : (
                    <DocsLayoutHeaderActions
                        hasSearch={props.hasSearch}
                        setSearchOpen={props.setSearchOpen}
                        hasAi={props.hasAi}
                        setAiOpen={props.setAiOpen}
                        classes={props.classes}
                        headerExtra={props.headerExtra}
                    />
                )}
            </AppBar.Trailing>
        </AppBar.Root>
    );
}

export function DocsLayoutMobileSidebar(
    props: DocsLayoutMobileSidebarProps,
): ReactNode {
    const ctx = useDocsContext();
    const isOpen = props.sidebarOpen ?? ctx.sidebarOpen;
    const setOpen = props.setSidebarOpen ?? ctx.setSidebarOpen;

    return (
        <SideSheet
            side="start"
            open={isOpen}
            onOpenChange={(details) => setOpen(details.open)}
            headline={props.title ?? ctx.tree.name ?? "Documentation"}
            closeLabel="Close navigation"
            body={
                <SidebarNav
                    header={props.sidebarHeader}
                    footer={props.sidebarFooter}
                />
            }
        />
    );
}

export function DocsLayoutSidebar(props: DocsLayoutSidebarProps): ReactNode {
    return (
        <Sidebar header={props.sidebarHeader} footer={props.sidebarFooter} />
    );
}

export function DocsLayoutMain(props: DocsLayoutMainProps): ReactNode {
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);

    return (
        <main className={(props.classes ?? classes).main}>
            {props.children}
        </main>
    );
}

/**
 * Full documentation shell: top navbar, search trigger, sidebar, search modal, and main slot.
 * Pass `slots` to replace any region with a render function receiving the layout data.
 */
export function DocsLayout(props: DocsLayoutProps): ReactNode {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const setSidebarOpen = ctx.setSidebarOpen;

    const toggleSidebar = useCallback(() => {
        setSidebarOpen(!ctx.sidebarOpen);
    }, [ctx.sidebarOpen, setSidebarOpen]);

    useEffect(() => {
        setSidebarOpen(false);
    }, [pathname, setSidebarOpen]);

    const resolvedTitle = props.title ?? ctx.tree.name ?? "Documentation";
    const resolvedHomeUrl = props.homeUrl ?? "/";
    const resolvedHeaderExtra = props.headerExtra ?? props.navExtra;

    const slotData: DocsLayoutSlotData = {
        title: resolvedTitle,
        homeUrl: resolvedHomeUrl,
        pathname,
        tree: ctx.tree,
        sidebarOpen: ctx.sidebarOpen,
        setSidebarOpen,
        toggleSidebar,
        hasSearch: Boolean(ctx.searchClient),
        searchOpen: ctx.searchOpen,
        setSearchOpen: ctx.setSearchOpen,
        hasAi: Boolean(ctx.aiClient),
        aiOpen: ctx.aiOpen,
        setAiOpen: ctx.setAiOpen,
        classes,
    };

    const resolvedSidebarHeader = props.slots?.sidebarHeader
        ? props.slots.sidebarHeader(slotData)
        : props.sidebarHeader;
    const resolvedSidebarFooter = props.slots?.sidebarFooter
        ? props.slots.sidebarFooter(slotData)
        : props.sidebarFooter;

    const menuTrigger = props.slots?.menuTrigger ? (
        props.slots.menuTrigger(slotData)
    ) : (
        <DocsLayoutMenuTrigger
            sidebarOpen={slotData.sidebarOpen}
            setSidebarOpen={slotData.setSidebarOpen}
            toggleSidebar={slotData.toggleSidebar}
        />
    );

    const brand = props.slots?.brand ? (
        props.slots.brand(slotData)
    ) : (
        <DocsLayoutBrand
            title={slotData.title}
            homeUrl={slotData.homeUrl}
            classes={slotData.classes}
        />
    );

    const searchTrigger = props.slots?.searchTrigger ? (
        props.slots.searchTrigger(slotData)
    ) : (
        <DocsLayoutSearchTrigger
            hasSearch={slotData.hasSearch}
            setSearchOpen={slotData.setSearchOpen}
            classes={slotData.classes}
        />
    );

    const aiTrigger = props.slots?.aiTrigger ? (
        props.slots.aiTrigger(slotData)
    ) : (
        <DocsLayoutAiTrigger
            hasAi={slotData.hasAi}
            setAiOpen={slotData.setAiOpen}
            classes={slotData.classes}
        />
    );

    const headerActionsProps: DocsLayoutHeaderActionsSlotProps = {
        ...slotData,
        headerExtra: resolvedHeaderExtra,
        searchTrigger,
        aiTrigger,
    };

    const actions = props.slots?.headerActions ? (
        props.slots.headerActions(headerActionsProps)
    ) : (
        <DocsLayoutHeaderActions
            hasSearch={slotData.hasSearch}
            setSearchOpen={slotData.setSearchOpen}
            hasAi={slotData.hasAi}
            setAiOpen={slotData.setAiOpen}
            classes={slotData.classes}
            headerExtra={resolvedHeaderExtra}
            searchTrigger={searchTrigger}
            aiTrigger={aiTrigger}
        />
    );

    const headerProps: DocsLayoutHeaderSlotProps = {
        ...slotData,
        menuTrigger,
        brand,
        actions,
        headerExtra: resolvedHeaderExtra,
    };

    const sidebarProps: DocsLayoutSidebarSlotProps = {
        ...slotData,
        sidebarHeader: resolvedSidebarHeader,
        sidebarFooter: resolvedSidebarFooter,
    };

    const mainProps: DocsLayoutMainSlotProps = {
        ...slotData,
        children: props.children,
    };

    const searchDialogProps: DocsLayoutSearchDialogSlotProps = {
        ...slotData,
        commandActions: props.commandActions,
    };

    return (
        <div className={classes.root}>
            {props.slots?.header ? (
                props.slots.header(headerProps)
            ) : (
                <DocsLayoutHeader
                    title={slotData.title}
                    homeUrl={slotData.homeUrl}
                    classes={slotData.classes}
                    headerExtra={resolvedHeaderExtra}
                    menuTrigger={menuTrigger}
                    brand={brand}
                    actions={actions}
                />
            )}

            {props.slots?.mobileSidebar ? (
                props.slots.mobileSidebar(sidebarProps)
            ) : (
                <DocsLayoutMobileSidebar
                    title={slotData.title}
                    sidebarOpen={slotData.sidebarOpen}
                    setSidebarOpen={slotData.setSidebarOpen}
                    sidebarHeader={resolvedSidebarHeader}
                    sidebarFooter={resolvedSidebarFooter}
                />
            )}

            <div className={classes.body}>
                {props.slots?.sidebar ? (
                    props.slots.sidebar(sidebarProps)
                ) : (
                    <DocsLayoutSidebar
                        sidebarHeader={resolvedSidebarHeader}
                        sidebarFooter={resolvedSidebarFooter}
                    />
                )}
                {props.slots?.main ? (
                    props.slots.main(mainProps)
                ) : (
                    <DocsLayoutMain classes={slotData.classes}>
                        {props.children}
                    </DocsLayoutMain>
                )}
            </div>

            {props.slots?.searchDialog ? (
                props.slots.searchDialog(searchDialogProps)
            ) : (
                <SearchDialog actions={props.commandActions} />
            )}

            {props.slots?.aiSheet ? (
                props.slots.aiSheet(slotData)
            ) : (
                <AskAiSheet />
            )}
        </div>
    );
}
