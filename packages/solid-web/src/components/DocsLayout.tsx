import type { CommandAction, PageTreeRoot } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { AppBar } from "@pureform/solid-web/app-bar";
import { Button } from "@pureform/solid-web/button";
import { IconButton } from "@pureform/solid-web/icon-button";
import { SideSheet } from "@pureform/solid-web/side-sheet";
import type { JSX } from "@solidjs/web";
import { Menu, Search, Sparkles, X } from "lucide";
import { createEffect, Show } from "solid-js";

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
    readonly title: JSX.Element;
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
    readonly headerExtra?: JSX.Element;
    readonly searchTrigger: JSX.Element;
    readonly aiTrigger: JSX.Element;
}

export interface DocsLayoutHeaderSlotProps extends DocsLayoutSlotData {
    readonly menuTrigger: JSX.Element;
    readonly brand: JSX.Element;
    readonly actions: JSX.Element;
    readonly headerExtra?: JSX.Element;
}

export interface DocsLayoutMobileSidebarSlotProps extends DocsLayoutSlotData {
    readonly sidebarHeader?: JSX.Element;
    readonly sidebarFooter?: JSX.Element;
}

export interface DocsLayoutSidebarSlotProps extends DocsLayoutSlotData {
    readonly sidebarHeader?: JSX.Element;
    readonly sidebarFooter?: JSX.Element;
}

export interface DocsLayoutMainSlotProps extends DocsLayoutSlotData {
    readonly children?: JSX.Element;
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
    readonly headerExtra?: JSX.Element;
    readonly searchTrigger?: JSX.Element;
    readonly aiTrigger?: JSX.Element;
}

export interface DocsLayoutHeaderProps extends PartialSlotData {
    readonly menuTrigger?: JSX.Element;
    readonly brand?: JSX.Element;
    readonly actions?: JSX.Element;
    readonly headerExtra?: JSX.Element;
}

export interface DocsLayoutMobileSidebarProps extends PartialSlotData {
    readonly sidebarHeader?: JSX.Element;
    readonly sidebarFooter?: JSX.Element;
}

export interface DocsLayoutSidebarProps extends PartialSlotData {
    readonly sidebarHeader?: JSX.Element;
    readonly sidebarFooter?: JSX.Element;
    readonly class?: string | undefined;
}

export interface DocsLayoutMainProps extends PartialSlotData {
    readonly children?: JSX.Element;
}

export interface DocsLayoutSlots {
    readonly header?:
        | ((props: DocsLayoutHeaderSlotProps) => JSX.Element)
        | undefined;
    readonly menuTrigger?:
        | ((props: DocsLayoutMenuTriggerSlotProps) => JSX.Element)
        | undefined;
    readonly brand?:
        | ((props: DocsLayoutBrandSlotProps) => JSX.Element)
        | undefined;
    readonly searchTrigger?:
        | ((props: DocsLayoutSearchTriggerSlotProps) => JSX.Element)
        | undefined;
    readonly aiTrigger?:
        | ((props: DocsLayoutAiTriggerSlotProps) => JSX.Element)
        | undefined;
    readonly headerActions?:
        | ((props: DocsLayoutHeaderActionsSlotProps) => JSX.Element)
        | undefined;
    readonly mobileSidebar?:
        | ((props: DocsLayoutMobileSidebarSlotProps) => JSX.Element)
        | undefined;
    readonly sidebar?:
        | ((props: DocsLayoutSidebarSlotProps) => JSX.Element)
        | undefined;
    readonly sidebarHeader?:
        | ((props: DocsLayoutSlotData) => JSX.Element)
        | undefined;
    readonly sidebarFooter?:
        | ((props: DocsLayoutSlotData) => JSX.Element)
        | undefined;
    readonly main?:
        | ((props: DocsLayoutMainSlotProps) => JSX.Element)
        | undefined;
    readonly searchDialog?:
        | ((props: DocsLayoutSearchDialogSlotProps) => JSX.Element)
        | undefined;
    readonly aiSheet?:
        | ((props: DocsLayoutAiSheetSlotProps) => JSX.Element)
        | undefined;
}

export interface DocsLayoutProps {
    readonly title?: JSX.Element;
    readonly homeUrl?: string | undefined;
    readonly headerExtra?: JSX.Element;
    readonly sidebarHeader?: JSX.Element;
    readonly sidebarFooter?: JSX.Element;
    readonly commandActions?: readonly CommandAction[] | undefined;
    readonly slots?: DocsLayoutSlots | undefined;
    readonly children?: JSX.Element;
}

function extendSlotData<T extends object>(
    base: DocsLayoutSlotData,
    extra: T,
): DocsLayoutSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as DocsLayoutSlotData & T;
}

export function DocsLayoutMenuTrigger(
    props: DocsLayoutMenuTriggerProps,
): JSX.Element {
    const ctx = useDocsContext();
    const isOpen = () => props.sidebarOpen ?? ctx.sidebarOpen();
    const onToggle = () => {
        if (props.toggleSidebar) {
            props.toggleSidebar();
            return;
        }
        const setOpen = props.setSidebarOpen ?? ctx.setSidebarOpen;
        setOpen(!isOpen());
    };

    return (
        <IconButton
            variant="standard"
            icon={<LucideIcon icon={Menu} />}
            aria-label="Toggle navigation menu"
            aria-expanded={isOpen() ? "true" : "false"}
            onClick={onToggle}
        />
    );
}

export function DocsLayoutBrand(props: DocsLayoutBrandProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const Link = ctx.adapter.Link;

    return (
        <Link
            href={props.homeUrl ?? "/"}
            class={(props.classes ?? classes()).headerTitle}
        >
            {props.title ?? ctx.tree().name}
        </Link>
    );
}

export function DocsLayoutSearchTrigger(
    props: DocsLayoutSearchTriggerProps,
): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const hasSearch = () => props.hasSearch ?? Boolean(ctx.searchClient());
    const openSearch = () => (props.setSearchOpen ?? ctx.setSearchOpen)(true);

    return (
        <Show when={hasSearch()}>
            <span class={(props.classes ?? classes()).searchIconTrigger}>
                <IconButton
                    variant="standard"
                    icon={<LucideIcon icon={Search} />}
                    aria-label="Search"
                    onClick={openSearch}
                />
            </span>
            <span class={(props.classes ?? classes()).searchTrigger}>
                <Button
                    variant="outlined"
                    size="small"
                    icon={<LucideIcon icon={Search} />}
                    label="Search ⌘K"
                    onClick={openSearch}
                />
            </span>
        </Show>
    );
}

export function DocsLayoutAiTrigger(
    props: DocsLayoutAiTriggerProps,
): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const hasAi = () => props.hasAi ?? Boolean(ctx.aiClient());
    const openAi = () => (props.setAiOpen ?? ctx.setAiOpen)(true);

    return (
        <Show when={hasAi()}>
            <span class={(props.classes ?? classes()).aiIconTrigger}>
                <IconButton
                    variant="standard"
                    icon={<LucideIcon icon={Sparkles} />}
                    aria-label="Ask AI"
                    onClick={openAi}
                />
            </span>
            <span class={(props.classes ?? classes()).aiTrigger}>
                <Button
                    variant="outlined"
                    size="small"
                    icon={<LucideIcon icon={Sparkles} />}
                    label="Ask AI"
                    aria-label="Open Ask Docs AI"
                    onClick={openAi}
                />
            </span>
        </Show>
    );
}

export function DocsLayoutHeaderActions(
    props: DocsLayoutHeaderActionsProps,
): JSX.Element {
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
            {props.headerExtra}
        </>
    );
}

export function DocsLayoutHeader(props: DocsLayoutHeaderProps): JSX.Element {
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const resolvedClasses = () => props.classes ?? classes();

    return (
        <AppBar.Root class={resolvedClasses().header}>
            <AppBar.Leading class={resolvedClasses().menuTrigger}>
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
            <AppBar.Content class={resolvedClasses().headerBrand}>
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
            <AppBar.Trailing class={resolvedClasses().headerActions}>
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
): JSX.Element {
    const ctx = useDocsContext();
    const isOpen = () => props.sidebarOpen ?? ctx.sidebarOpen();
    const setOpen = (open: boolean) =>
        (props.setSidebarOpen ?? ctx.setSidebarOpen)(open);

    return (
        <SideSheet.Root
            side="start"
            open={isOpen()}
            onOpenChange={(details) => setOpen(details.open)}
        >
            <SideSheet.Backdrop />
            <SideSheet.Positioner>
                <SideSheet.Content>
                    <SideSheet.Header>
                        <SideSheet.Headline>
                            {props.title ?? ctx.tree().name}
                        </SideSheet.Headline>
                        <SideSheet.CloseTrigger
                            as={IconButton}
                            aria-label="Close navigation"
                            icon={<LucideIcon icon={X} size={20} />}
                        />
                    </SideSheet.Header>
                    <SideSheet.Body>
                        <SidebarNav
                            header={props.sidebarHeader}
                            footer={props.sidebarFooter}
                        />
                    </SideSheet.Body>
                </SideSheet.Content>
            </SideSheet.Positioner>
        </SideSheet.Root>
    );
}

export function DocsLayoutSidebar(props: DocsLayoutSidebarProps): JSX.Element {
    return (
        <Sidebar
            class={props.class}
            header={props.sidebarHeader}
            footer={props.sidebarFooter}
        />
    );
}

export function DocsLayoutMain(props: DocsLayoutMainProps): JSX.Element {
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);

    return (
        <main class={(props.classes ?? classes()).main}>{props.children}</main>
    );
}

export function DocsLayout(props: DocsLayoutProps): JSX.Element {
    const ctx = useDocsContext();
    const classes = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const pathname = ctx.adapter.usePathname();

    const toggleSidebar = () => {
        ctx.setSidebarOpen(!ctx.sidebarOpen());
    };

    createEffect(
        () => pathname(),
        () => {
            ctx.setSidebarOpen(false);
        },
    );

    const slotData: DocsLayoutSlotData = {
        get title() {
            return props.title ?? ctx.tree().name;
        },
        get homeUrl() {
            return props.homeUrl ?? "/";
        },
        get pathname() {
            return pathname();
        },
        get tree() {
            return ctx.tree();
        },
        get sidebarOpen() {
            return ctx.sidebarOpen();
        },
        setSidebarOpen: ctx.setSidebarOpen,
        toggleSidebar,
        get hasSearch() {
            return Boolean(ctx.searchClient());
        },
        get searchOpen() {
            return ctx.searchOpen();
        },
        setSearchOpen: ctx.setSearchOpen,
        get hasAi() {
            return Boolean(ctx.aiClient());
        },
        get aiOpen() {
            return ctx.aiOpen();
        },
        setAiOpen: ctx.setAiOpen,
        get classes() {
            return classes();
        },
    };

    const resolveSidebarHeader = (): JSX.Element =>
        props.slots?.sidebarHeader
            ? props.slots.sidebarHeader(slotData)
            : props.sidebarHeader;

    const resolveSidebarFooter = (): JSX.Element =>
        props.slots?.sidebarFooter
            ? props.slots.sidebarFooter(slotData)
            : props.sidebarFooter;

    const renderMenuTrigger = (): JSX.Element =>
        props.slots?.menuTrigger ? (
            props.slots.menuTrigger(slotData)
        ) : (
            <DocsLayoutMenuTrigger
                sidebarOpen={slotData.sidebarOpen}
                setSidebarOpen={slotData.setSidebarOpen}
                toggleSidebar={slotData.toggleSidebar}
            />
        );

    const renderBrand = (): JSX.Element =>
        props.slots?.brand ? (
            props.slots.brand(slotData)
        ) : (
            <DocsLayoutBrand
                title={slotData.title}
                homeUrl={slotData.homeUrl}
                classes={slotData.classes}
            />
        );

    const renderSearchTrigger = (): JSX.Element =>
        props.slots?.searchTrigger ? (
            props.slots.searchTrigger(slotData)
        ) : (
            <DocsLayoutSearchTrigger
                hasSearch={slotData.hasSearch}
                setSearchOpen={slotData.setSearchOpen}
                classes={slotData.classes}
            />
        );

    const renderAiTrigger = (): JSX.Element =>
        props.slots?.aiTrigger ? (
            props.slots.aiTrigger(slotData)
        ) : (
            <DocsLayoutAiTrigger
                hasAi={slotData.hasAi}
                setAiOpen={slotData.setAiOpen}
                classes={slotData.classes}
            />
        );

    const headerActionsProps = extendSlotData(slotData, {
        get headerExtra() {
            return props.headerExtra;
        },
        get searchTrigger() {
            return renderSearchTrigger();
        },
        get aiTrigger() {
            return renderAiTrigger();
        },
    });

    const renderHeaderActions = (): JSX.Element =>
        props.slots?.headerActions ? (
            props.slots.headerActions(headerActionsProps)
        ) : (
            <DocsLayoutHeaderActions
                hasSearch={slotData.hasSearch}
                setSearchOpen={slotData.setSearchOpen}
                hasAi={slotData.hasAi}
                setAiOpen={slotData.setAiOpen}
                classes={slotData.classes}
                headerExtra={props.headerExtra}
                searchTrigger={renderSearchTrigger()}
                aiTrigger={renderAiTrigger()}
            />
        );

    const headerProps = extendSlotData(slotData, {
        get menuTrigger() {
            return renderMenuTrigger();
        },
        get brand() {
            return renderBrand();
        },
        get actions() {
            return renderHeaderActions();
        },
        get headerExtra() {
            return props.headerExtra;
        },
    });

    const sidebarProps = extendSlotData(slotData, {
        get sidebarHeader() {
            return resolveSidebarHeader();
        },
        get sidebarFooter() {
            return resolveSidebarFooter();
        },
    });

    const mainProps = extendSlotData(slotData, {
        get children() {
            return props.children;
        },
    });

    const searchDialogProps = extendSlotData(slotData, {
        get commandActions() {
            return props.commandActions;
        },
    });

    return (
        <div class={classes().root}>
            {props.slots?.header ? (
                props.slots.header(headerProps)
            ) : (
                <DocsLayoutHeader
                    title={slotData.title}
                    homeUrl={slotData.homeUrl}
                    classes={slotData.classes}
                    headerExtra={props.headerExtra}
                    menuTrigger={renderMenuTrigger()}
                    brand={renderBrand()}
                    actions={renderHeaderActions()}
                />
            )}

            {props.slots?.mobileSidebar ? (
                props.slots.mobileSidebar(sidebarProps)
            ) : (
                <DocsLayoutMobileSidebar
                    title={slotData.title}
                    sidebarOpen={slotData.sidebarOpen}
                    setSidebarOpen={slotData.setSidebarOpen}
                    sidebarHeader={resolveSidebarHeader()}
                    sidebarFooter={resolveSidebarFooter()}
                />
            )}

            <div class={classes().body}>
                {props.slots?.sidebar ? (
                    props.slots.sidebar(sidebarProps)
                ) : (
                    <DocsLayoutSidebar
                        sidebarHeader={resolveSidebarHeader()}
                        sidebarFooter={resolveSidebarFooter()}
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
