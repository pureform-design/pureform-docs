import type { SearchHit } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface SearchDialogProps {
    readonly placeholder?: string | undefined;
}

export function SearchDialog(props: SearchDialogProps): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const navigate = ctx.adapter.useNavigate();

    const [query, setQuery] = createSignal("");
    const [hits, setHits] = createSignal<readonly SearchHit[]>([]);
    const [activeIndex, setActiveIndex] = createSignal(0);

    createEffect(
        () => undefined,
        () => {
            if (typeof window === "undefined") return;
            const onKeyDown = (event: KeyboardEvent) => {
                if (
                    (event.metaKey || event.ctrlKey) &&
                    event.key.toLowerCase() === "k"
                ) {
                    event.preventDefault();
                    ctx.setSearchOpen(!ctx.searchOpen());
                } else if (event.key === "Escape" && ctx.searchOpen()) {
                    ctx.setSearchOpen(false);
                }
            };
            window.addEventListener("keydown", onKeyDown);
            return () => window.removeEventListener("keydown", onKeyDown);
        },
    );

    const runSearch = async (text: string) => {
        setQuery(text);
        setActiveIndex(0);
        const client = ctx.searchClient();
        if (!client || !text.trim()) {
            setHits([]);
            return;
        }
        const results = await client.search({
            query: text,
            locale: ctx.locale(),
        });
        setHits(results);
    };

    const selectHit = (hit: SearchHit) => {
        ctx.setSearchOpen(false);
        setQuery("");
        setHits([]);
        navigate(hit.url);
    };

    return (
        <Show when={ctx.searchOpen()}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Search documentation"
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        ctx.setSearchOpen(false);
                    }
                }}
                style={{
                    position: "fixed",
                    inset: 0,
                    "z-index": 50,
                    display: "flex",
                    "align-items": "flex-start",
                    "justify-content": "center",
                    "padding-top": "12vh",
                    "background-color": "rgba(0, 0, 0, 0.45)",
                }}
            >
                <div
                    style={{
                        width: "min(36rem, 92vw)",
                        "border-radius": "0.75rem",
                        border: `1px solid ${tokens().outlineVariant}`,
                        "background-color": tokens().surface,
                        color: tokens().onSurface,
                        overflow: "hidden",
                    }}
                >
                    <input
                        type="search"
                        value={query()}
                        placeholder={props.placeholder ?? "Search docs…"}
                        aria-label="Search documentation"
                        onInput={(event) => {
                            void runSearch(event.currentTarget.value);
                        }}
                        onKeyDown={(event) => {
                            const current = hits();
                            if (event.key === "ArrowDown") {
                                event.preventDefault();
                                setActiveIndex((i) =>
                                    Math.min(
                                        i + 1,
                                        Math.max(0, current.length - 1),
                                    ),
                                );
                            } else if (event.key === "ArrowUp") {
                                event.preventDefault();
                                setActiveIndex((i) => Math.max(0, i - 1));
                            } else if (event.key === "Enter") {
                                const hit = current[activeIndex()];
                                if (hit) {
                                    event.preventDefault();
                                    selectHit(hit);
                                }
                            }
                        }}
                        style={{
                            width: "100%",
                            padding: "0.875rem 1rem",
                            border: "none",
                            "border-bottom": `1px solid ${tokens().outlineVariant}`,
                            "background-color": "transparent",
                            color: tokens().onSurface,
                            "font-size": "0.9375rem",
                            outline: "none",
                        }}
                    />

                    <ul
                        role="listbox"
                        style={{
                            "list-style": "none",
                            margin: 0,
                            padding: "0.5rem",
                            "max-height": "22rem",
                            "overflow-y": "auto",
                        }}
                    >
                        <For
                            each={hits()}
                            fallback={
                                <li
                                    style={{
                                        padding: "0.75rem",
                                        "font-size": "0.875rem",
                                        color: tokens().onSurfaceVariant,
                                    }}
                                >
                                    {query().trim()
                                        ? "No results found."
                                        : "Type to search documentation."}
                                </li>
                            }
                        >
                            {(hit, idx) => (
                                <li
                                    role="option"
                                    aria-selected={
                                        idx() === activeIndex()
                                            ? "true"
                                            : "false"
                                    }
                                >
                                    <button
                                        type="button"
                                        onClick={() => selectHit(hit)}
                                        style={{
                                            width: "100%",
                                            "text-align": "left",
                                            padding: "0.625rem 0.75rem",
                                            "border-radius": "0.5rem",
                                            border: "none",
                                            cursor: "pointer",
                                            "background-color":
                                                idx() === activeIndex()
                                                    ? tokens()
                                                          .surfaceContainerHigh
                                                    : "transparent",
                                            color: tokens().onSurface,
                                        }}
                                    >
                                        <div style={{ "font-weight": "600" }}>
                                            {hit.title}
                                        </div>
                                        <div
                                            style={{
                                                "font-size": "0.8125rem",
                                                color: tokens()
                                                    .onSurfaceVariant,
                                            }}
                                        >
                                            {hit.content}
                                        </div>
                                    </button>
                                </li>
                            )}
                        </For>
                    </ul>
                </div>
            </div>
        </Show>
    );
}
