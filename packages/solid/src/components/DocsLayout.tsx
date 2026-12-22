import type { CommandAction } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { AppBar } from "@pureform/solid/app-bar";
import { Button } from "@pureform/solid/button";
import { IconButton } from "@pureform/solid/icon-button";
import { SideSheet } from "@pureform/solid/side-sheet";
import type { JSX } from "@solidjs/web";
import { Menu, Search, Sparkles, X } from "lucide";
import { createEffect, createSignal, Show } from "solid-js";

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
    readonly title?: string | undefined;
    readonly homeUrl?: string | undefined;
    readonly headerExtra?: JSX.Element;
    readonly commandActions?: readonly CommandAction[] | undefined;
    readonly children?: JSX.Element;
}

export function DocsLayout(props: DocsLayoutProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const Link = ctx.adapter.Link;
    const pathname = ctx.adapter.usePathname();
    const [sidebarOpen, setSidebarOpen] = createSignal(false);

    createEffect(
        () => pathname(),
        () => {
            setSidebarOpen(false);
        },
    );

    return (
        <div class={slots().root}>
            <AppBar.Root class={slots().header}>
                <AppBar.Leading class={slots().menuTrigger}>
                    <IconButton
                        variant="standard"
                        icon={<LucideIcon icon={Menu} />}
                        aria-label="Toggle navigation menu"
                        aria-expanded={sidebarOpen() ? "true" : "false"}
                        onClick={() => setSidebarOpen((open) => !open)}
                    />
                </AppBar.Leading>
                <AppBar.Content class={slots().headerBrand}>
                    <AppBar.Headline>
                        <Link
                            href={props.homeUrl ?? "/"}
                            class={slots().headerTitle}
                        >
                            {props.title ?? ctx.tree().name}
                        </Link>
                    </AppBar.Headline>
                </AppBar.Content>
                <AppBar.Trailing class={slots().headerActions}>
                    <Show when={ctx.searchClient()}>
                        <span class={slots().searchIconTrigger}>
                            <IconButton
                                variant="standard"
                                icon={<LucideIcon icon={Search} />}
                                aria-label="Search"
                                onClick={() => ctx.setSearchOpen(true)}
                            />
                        </span>
                        <span class={slots().searchTrigger}>
                            <Button
                                variant="outlined"
                                size="small"
                                icon={<LucideIcon icon={Search} />}
                                label="Search ⌘K"
                                onClick={() => ctx.setSearchOpen(true)}
                            />
                        </span>
                    </Show>
                    <Show when={ctx.aiClient()}>
                        <span class={slots().aiIconTrigger}>
                            <IconButton
                                variant="standard"
                                icon={<LucideIcon icon={Sparkles} />}
                                aria-label="Ask AI"
                                onClick={() => ctx.setAiOpen(true)}
                            />
                        </span>
                        <span class={slots().aiTrigger}>
                            <Button
                                variant="outlined"
                                size="small"
                                icon={<LucideIcon icon={Sparkles} />}
                                label="Ask AI"
                                aria-label="Open Ask Docs AI"
                                onClick={() => ctx.setAiOpen(true)}
                            />
                        </span>
                    </Show>
                    <VersionSelect />
                    <LocaleSelect />
                    <ThemeToggle />
                    {props.headerExtra}
                </AppBar.Trailing>
            </AppBar.Root>

            <SideSheet.Root
                side="start"
                open={sidebarOpen()}
                onOpenChange={(details) => setSidebarOpen(details.open)}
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
                            <SidebarNav />
                        </SideSheet.Body>
                    </SideSheet.Content>
                </SideSheet.Positioner>
            </SideSheet.Root>

            <div class={slots().body}>
                <Sidebar />
                <main class={slots().main}>{props.children}</main>
            </div>

            <SearchDialog actions={props.commandActions} />
            <AskAiSheet />
        </div>
    );
}
