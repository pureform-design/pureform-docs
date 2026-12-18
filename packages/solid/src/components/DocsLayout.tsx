import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { LocaleSelect, ThemeToggle } from "./Controls.js";
import { SearchDialog } from "./SearchDialog.js";
import { Sidebar } from "./Sidebar.js";

export interface DocsLayoutProps {
    readonly title?: string | undefined;
    readonly homeUrl?: string | undefined;
    readonly headerExtra?: JSX.Element;
    readonly children?: JSX.Element;
}

export function DocsLayout(props: DocsLayoutProps): JSX.Element {
    const ctx = useDocsContext();
    const Link = ctx.adapter.Link;

    return (
        <div class="pf-docs-layout">
            <header class="pf-docs-header">
                <div class="pf-docs-header-brand">
                    <Link href={props.homeUrl ?? "/docs"}>
                        <span class="pf-docs-header-title">
                            {props.title ?? ctx.tree().name}
                        </span>
                    </Link>
                </div>

                <div class="pf-docs-header-actions">
                    <Show when={ctx.searchClient()}>
                        <button
                            type="button"
                            class="pf-docs-search-trigger"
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

            <div class="pf-docs-body">
                <Sidebar />
                <main class="pf-docs-main">{props.children}</main>
            </div>

            <SearchDialog />
        </div>
    );
}
