import { useMdxTokens } from "@pureform-mdx/solid";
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
    const tokens = useMdxTokens();
    const Link = ctx.adapter.Link;

    return (
        <div
            style={{
                "min-height": "100vh",
                display: "flex",
                "flex-direction": "column",
                "background-color": tokens().surface,
                color: tokens().onSurface,
            }}
        >
            <header
                style={{
                    position: "sticky",
                    top: 0,
                    "z-index": 20,
                    height: "3.5rem",
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                    padding: "0 1.25rem",
                    "border-bottom": `1px solid ${tokens().outlineVariant}`,
                    "background-color": tokens().surface,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        "align-items": "center",
                        gap: "0.75rem",
                    }}
                >
                    <Link href={props.homeUrl ?? "/docs"}>
                        <span
                            style={{
                                "font-weight": "700",
                                "font-size": "1rem",
                                color: tokens().onSurface,
                            }}
                        >
                            {props.title ?? ctx.tree().name}
                        </span>
                    </Link>
                </div>

                <div
                    style={{
                        display: "flex",
                        "align-items": "center",
                        gap: "0.5rem",
                    }}
                >
                    <Show when={ctx.searchClient()}>
                        <button
                            type="button"
                            onClick={() => ctx.setSearchOpen(true)}
                            style={{
                                padding: "0.375rem 0.75rem",
                                "border-radius": "0.375rem",
                                border: `1px solid ${tokens().outlineVariant}`,
                                "background-color":
                                    tokens().surfaceContainerLow,
                                color: tokens().onSurfaceVariant,
                                "font-size": "0.8125rem",
                                cursor: "pointer",
                            }}
                        >
                            Search ⌘K
                        </button>
                    </Show>
                    <LocaleSelect />
                    <ThemeToggle />
                    {props.headerExtra}
                </div>
            </header>

            <div style={{ display: "flex", flex: 1 }}>
                <Sidebar />
                <main style={{ flex: 1, "min-width": 0 }}>
                    {props.children}
                </main>
            </div>

            <SearchDialog />
        </div>
    );
}
