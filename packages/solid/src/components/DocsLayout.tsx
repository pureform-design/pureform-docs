import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";
import { LocaleSelect, ThemeToggle } from "./Controls.js";
import { SearchDialog } from "./SearchDialog.js";
import { Sidebar } from "./Sidebar.js";

const LAYOUT_SLOTS = {
    root: "pf-docs-layout",
    header: "pf-docs-header",
    headerBrand: "pf-docs-header-brand",
    headerTitle: "pf-docs-header-title",
    headerActions: "pf-docs-header-actions",
    searchTrigger: "pf-docs-search-trigger",
    body: "pf-docs-body",
    main: "pf-docs-main",
} as const;

export interface DocsLayoutProps {
    readonly title?: string | undefined;
    readonly homeUrl?: string | undefined;
    readonly headerExtra?: JSX.Element;
    readonly children?: JSX.Element;
}

export function DocsLayout(props: DocsLayoutProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsLayout", LAYOUT_SLOTS);
    const Link = ctx.adapter.Link;

    return (
        <div class={slots().root}>
            <header class={slots().header}>
                <div class={slots().headerBrand}>
                    <Link href={props.homeUrl ?? "/docs"}>
                        <span class={slots().headerTitle}>
                            {props.title ?? ctx.tree().name}
                        </span>
                    </Link>
                </div>

                <div class={slots().headerActions}>
                    <Show when={ctx.searchClient()}>
                        <button
                            type="button"
                            class={slots().searchTrigger}
                            onClick={() => ctx.setSearchOpen(true)}
                        >
                            Search ⌘K
                        </button>
                    </Show>
                    <LocaleSelect />
                    <ThemeToggle />
                    {props.headerExtra}
                </div>
            </header>

            <div class={slots().body}>
                <Sidebar />
                <main class={slots().main}>{props.children}</main>
            </div>

            <SearchDialog />
        </div>
    );
}
