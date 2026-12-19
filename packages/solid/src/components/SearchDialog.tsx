import type { SearchHit } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const SEARCH_DIALOG_SLOTS = {
    backdrop: "pf-docs-search-backdrop",
    panel: "pf-docs-search-panel",
    input: "pf-docs-search-input",
    results: "pf-docs-search-results",
    empty: "pf-docs-search-empty",
    item: "pf-docs-search-item",
    itemTitle: "pf-docs-search-item-title",
    itemSnippet: "pf-docs-search-item-snippet",
} as const;

export interface SearchDialogProps {
    readonly placeholder?: string | undefined;
}

export function SearchDialog(props: SearchDialogProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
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
                class={slots().backdrop}
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        ctx.setSearchOpen(false);
                    }
                }}
            >
                <div class={slots().panel}>
                    <input
                        type="search"
                        class={slots().input}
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
                    />

                    <ul role="listbox" class={slots().results}>
                        <For
                            each={hits()}
                            fallback={
                                <li class={slots().empty}>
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
                                        class={slots().item}
                                        data-active={
                                            idx() === activeIndex()
                                                ? "true"
                                                : undefined
                                        }
                                        aria-current={
                                            idx() === activeIndex()
                                                ? "true"
                                                : undefined
                                        }
                                        onClick={() => selectHit(hit)}
                                    >
                                        <div class={slots().itemTitle}>
                                            {hit.title}
                                        </div>
                                        <div class={slots().itemSnippet}>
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
