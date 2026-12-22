import {
    buildBuiltinCommandActions,
    filterCommandActions,
    stepPaletteIndex,
    type CommandAction,
    type SearchHit,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Dialog } from "@pureform/solid/dialog";
import { SearchBar } from "@pureform/solid/search-bar";
import { Skeleton } from "@pureform/solid/skeleton";
import { Text } from "@pureform/solid/text";
import type { JSX } from "@solidjs/web";
import { Search } from "lucide";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const SEARCH_DIALOG_SLOTS = {
    backdrop: "pf-docs-search-backdrop",
    panel: "pf-docs-search-panel",
    input: "pf-docs-search-input",
    results: "pf-docs-search-results",
    groupLabel: "pf-docs-search-group-label",
    empty: "pf-docs-search-empty",
    loading: "pf-docs-search-loading",
    item: "pf-docs-search-item",
    itemTitle: "pf-docs-search-item-title",
    itemSnippet: "pf-docs-search-item-snippet",
} as const;

export interface SearchDialogProps {
    readonly placeholder?: string | undefined;
    /** Optional custom command palette actions surfaced alongside search results. */
    readonly actions?: readonly CommandAction[] | undefined;
    /** Include built-in quick actions (Toggle theme, Copy page URL, Switch locale). Defaults to `true`. */
    readonly enableBuiltinActions?: boolean | undefined;
}

type PaletteEntry =
    | { readonly kind: "hit"; readonly id: string; readonly hit: SearchHit }
    | {
          readonly kind: "action";
          readonly id: string;
          readonly action: CommandAction;
      };

export function SearchDialog(props: SearchDialogProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const navigate = ctx.adapter.useNavigate();
    const pathname = ctx.adapter.usePathname();

    const [query, setQuery] = createSignal("");
    const [hits, setHits] = createSignal<readonly SearchHit[]>([]);
    const [searching, setSearching] = createSignal(false);
    const [activeIndex, setActiveIndex] = createSignal(0);
    let searchRequestId = 0;

    const builtinActions = createMemo<readonly CommandAction[]>(() =>
        buildBuiltinCommandActions({
            enabled: props.enableBuiltinActions,
            languages: ctx.languages(),
            i18n: ctx.i18n(),
            locale: ctx.locale(),
            onLocaleChange: ctx.onLocaleChange,
            baseUrl: ctx.baseUrl(),
            versions: ctx.versions(),
            version: ctx.version(),
            onVersionChange: ctx.onVersionChange,
            getPathname: pathname,
            navigate,
        }),
    );

    const filteredActions = createMemo<readonly CommandAction[]>(() =>
        filterCommandActions(
            [...(props.actions ?? []), ...builtinActions()],
            query(),
        ),
    );

    const entries = createMemo<readonly PaletteEntry[]>(() => {
        const list: PaletteEntry[] = [];
        for (const hit of hits()) {
            list.push({ kind: "hit", id: `hit:${hit.id}`, hit });
        }
        for (const action of filteredActions()) {
            list.push({ kind: "action", id: `action:${action.id}`, action });
        }
        return list;
    });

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
        const requestId = ++searchRequestId;
        setQuery(text);
        setActiveIndex(0);
        const client = ctx.searchClient();
        if (!client || !text.trim()) {
            setHits([]);
            setSearching(false);
            return;
        }
        setSearching(true);
        try {
            const results = await client.search({
                query: text,
                locale: ctx.locale(),
            });
            if (requestId === searchRequestId) {
                setHits(results);
            }
        } finally {
            if (requestId === searchRequestId) {
                setSearching(false);
            }
        }
    };

    const selectEntry = (entry: PaletteEntry) => {
        searchRequestId++;
        ctx.setSearchOpen(false);
        setQuery("");
        setHits([]);
        setSearching(false);
        if (entry.kind === "hit") {
            navigate(entry.hit.url);
        } else {
            void entry.action.onSelect();
        }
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
                                    props.placeholder ??
                                    "Search docs or run a command…"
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
                                        const current = entries();
                                        if (event.key === "ArrowDown") {
                                            event.preventDefault();
                                            setActiveIndex((i) =>
                                                stepPaletteIndex(
                                                    i,
                                                    1,
                                                    current.length,
                                                ),
                                            );
                                        } else if (event.key === "ArrowUp") {
                                            event.preventDefault();
                                            setActiveIndex((i) =>
                                                stepPaletteIndex(
                                                    i,
                                                    -1,
                                                    current.length,
                                                ),
                                            );
                                        } else if (event.key === "Enter") {
                                            const entry =
                                                current[activeIndex()];
                                            if (entry) {
                                                event.preventDefault();
                                                selectEntry(entry);
                                            }
                                        }
                                    }}
                                />
                            </SearchBar.Root>

                            <ul role="listbox" class={slots().results}>
                                <Show
                                    when={
                                        searching() &&
                                        hits().length === 0 &&
                                        filteredActions().length === 0
                                    }
                                >
                                    <li class={slots().loading}>
                                        <Skeleton
                                            shape="text"
                                            animation="shimmer"
                                            label="Searching documentation"
                                            tokens={{ width: "60%" }}
                                        />
                                        <Skeleton
                                            shape="text"
                                            animation="shimmer"
                                            tokens={{ width: "90%" }}
                                        />
                                        <Skeleton
                                            shape="text"
                                            animation="shimmer"
                                            tokens={{ width: "75%" }}
                                        />
                                    </li>
                                </Show>
                                <Show
                                    when={
                                        hits().length > 0 ||
                                        filteredActions().length > 0
                                    }
                                    fallback={
                                        <Show when={!searching()}>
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
                                        </Show>
                                    }
                                >
                                    <For each={hits()}>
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
                                                    data-selected={
                                                        idx() === activeIndex()
                                                            ? ""
                                                            : undefined
                                                    }
                                                    aria-current={
                                                        idx() === activeIndex()
                                                            ? "true"
                                                            : undefined
                                                    }
                                                    onClick={() =>
                                                        selectEntry({
                                                            kind: "hit",
                                                            id: `hit:${hit.id}`,
                                                            hit,
                                                        })
                                                    }
                                                >
                                                    <Text
                                                        as="div"
                                                        textStyle="titleSmall"
                                                        class={
                                                            slots().itemTitle
                                                        }
                                                    >
                                                        {hit.title}
                                                    </Text>
                                                    <Text
                                                        as="div"
                                                        textStyle="bodySmall"
                                                        class={
                                                            slots().itemSnippet
                                                        }
                                                    >
                                                        {hit.content}
                                                    </Text>
                                                </button>
                                            </li>
                                        )}
                                    </For>
                                    <For each={filteredActions()}>
                                        {(action, idx) => {
                                            const entryIndex = () =>
                                                hits().length + idx();
                                            return (
                                                <li
                                                    role="option"
                                                    aria-selected={
                                                        entryIndex() ===
                                                        activeIndex()
                                                            ? "true"
                                                            : "false"
                                                    }
                                                >
                                                    <button
                                                        type="button"
                                                        class={slots().item}
                                                        data-active={
                                                            entryIndex() ===
                                                            activeIndex()
                                                                ? "true"
                                                                : undefined
                                                        }
                                                        data-selected={
                                                            entryIndex() ===
                                                            activeIndex()
                                                                ? ""
                                                                : undefined
                                                        }
                                                        aria-current={
                                                            entryIndex() ===
                                                            activeIndex()
                                                                ? "true"
                                                                : undefined
                                                        }
                                                        onClick={() =>
                                                            selectEntry({
                                                                kind: "action",
                                                                id: `action:${action.id}`,
                                                                action,
                                                            })
                                                        }
                                                    >
                                                        <Text
                                                            as="div"
                                                            textStyle="titleSmall"
                                                            class={
                                                                slots()
                                                                    .itemTitle
                                                            }
                                                        >
                                                            {action.title}
                                                        </Text>
                                                        <Show
                                                            when={
                                                                action.description
                                                            }
                                                        >
                                                            <Text
                                                                as="div"
                                                                textStyle="bodySmall"
                                                                class={
                                                                    slots()
                                                                        .itemSnippet
                                                                }
                                                            >
                                                                {
                                                                    action.description
                                                                }
                                                            </Text>
                                                        </Show>
                                                    </button>
                                                </li>
                                            );
                                        }}
                                    </For>
                                </Show>
                            </ul>
                        </Dialog.Body>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Dialog.Root>
        </Show>
    );
}
