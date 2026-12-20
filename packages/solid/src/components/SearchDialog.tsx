import type { SearchHit } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Dialog } from "@pureform/solid/dialog";
import { SearchBar } from "@pureform/solid/search-bar";
import { Text } from "@pureform/solid/text";
import type { JSX } from "@solidjs/web";
import { Search } from "lucide";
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
            <Dialog.Root
                open={ctx.searchOpen()}
                scrollable={false}
                onOpenChange={(details) => ctx.setSearchOpen(details.open)}
            >
                <Dialog.Backdrop class={slots().backdrop} />
                <Dialog.Positioner>
                    <Dialog.Content
                        aria-label="Search documentation"
                        class={slots().panel}
                    >
                        <Dialog.Body>
                            <SearchBar.Root
                                value={query()}
                                placeholder={
                                    props.placeholder ?? "Search docs…"
                                }
                                onValueChange={(details) => {
                                    void runSearch(details.value);
                                }}
                            >
                                <SearchBar.Leading>
                                    <LucideIcon icon={Search} />
                                </SearchBar.Leading>
                                <SearchBar.Input
                                    class={slots().input}
                                    aria-label="Search documentation"
                                    onKeyDown={(event) => {
                                        const current = hits();
                                        if (event.key === "ArrowDown") {
                                            event.preventDefault();
                                            setActiveIndex((i) =>
                                                Math.min(
                                                    i + 1,
                                                    Math.max(
                                                        0,
                                                        current.length - 1,
                                                    ),
                                                ),
                                            );
                                        } else if (event.key === "ArrowUp") {
                                            event.preventDefault();
                                            setActiveIndex((i) =>
                                                Math.max(0, i - 1),
                                            );
                                        } else if (event.key === "Enter") {
                                            const hit = current[activeIndex()];
                                            if (hit) {
                                                event.preventDefault();
                                                selectHit(hit);
                                            }
                                        }
                                    }}
                                />
                            </SearchBar.Root>

                            <ul role="listbox" class={slots().results}>
                                <For
                                    each={hits()}
                                    fallback={
                                        <li class={slots().empty}>
                                            <Text
                                                as="span"
                                                textStyle="bodyMedium"
                                            >
                                                {query().trim()
                                                    ? "No results found."
                                                    : "Type to search documentation."}
                                            </Text>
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
                                                <Text
                                                    as="div"
                                                    textStyle="titleSmall"
                                                    class={slots().itemTitle}
                                                >
                                                    {hit.title}
                                                </Text>
                                                <Text
                                                    as="div"
                                                    textStyle="bodySmall"
                                                    class={slots().itemSnippet}
                                                >
                                                    {hit.content}
                                                </Text>
                                            </button>
                                        </li>
                                    )}
                                </For>
                            </ul>
                        </Dialog.Body>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Dialog.Root>
        </Show>
    );
}
