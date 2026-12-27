import {
    buildBuiltinCommandActions,
    filterCommandActions,
    stepPaletteIndex,
    type CommandAction,
    type SearchHit,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Dialog } from "@pureform/solid-web/dialog";
import { SearchBar } from "@pureform/solid-web/search-bar";
import { Skeleton } from "@pureform/solid-web/skeleton";
import { Text } from "@pureform/solid-web/text";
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

export interface SearchDialogClassNames {
    readonly backdrop: string;
    readonly panel: string;
    readonly input: string;
    readonly results: string;
    readonly groupLabel: string;
    readonly empty: string;
    readonly loading: string;
    readonly item: string;
    readonly itemTitle: string;
    readonly itemSnippet: string;
}

export interface SearchDialogSlotData {
    readonly query: string;
    readonly setQuery: (query: string) => void;
    readonly hits: readonly SearchHit[];
    readonly actions: readonly CommandAction[];
    readonly searching: boolean;
    readonly activeIndex: number;
    readonly open: boolean;
    readonly setOpen: (open: boolean) => void;
    readonly classes: SearchDialogClassNames;
}

export interface SearchDialogHitSlotProps extends SearchDialogSlotData {
    readonly hit: SearchHit;
    readonly index: number;
    readonly active: boolean;
    readonly onSelect: () => void;
}

export interface SearchDialogActionSlotProps extends SearchDialogSlotData {
    readonly action: CommandAction;
    readonly index: number;
    readonly active: boolean;
    readonly onSelect: () => void;
}

export interface SearchDialogSlots {
    readonly loading?:
        | ((props: SearchDialogSlotData) => JSX.Element)
        | undefined;
    readonly empty?: ((props: SearchDialogSlotData) => JSX.Element) | undefined;
    readonly hit?:
        | ((props: SearchDialogHitSlotProps) => JSX.Element)
        | undefined;
    readonly action?:
        | ((props: SearchDialogActionSlotProps) => JSX.Element)
        | undefined;
}

export interface SearchDialogLoadingProps {
    readonly classes?: SearchDialogClassNames | undefined;
}

export interface SearchDialogEmptyProps {
    readonly query: string;
    readonly classes?: SearchDialogClassNames | undefined;
}

export interface SearchDialogHitItemProps {
    readonly hit: SearchHit;
    readonly active: boolean;
    readonly onSelect: () => void;
    readonly classes?: SearchDialogClassNames | undefined;
}

export interface SearchDialogActionItemProps {
    readonly action: CommandAction;
    readonly active: boolean;
    readonly onSelect: () => void;
    readonly classes?: SearchDialogClassNames | undefined;
}

export const DEFAULT_SEARCH_DEBOUNCE_MS = 150;

export interface SearchDialogProps {
    readonly placeholder?: string | undefined;
    /** Optional custom command palette actions surfaced alongside search results. */
    readonly actions?: readonly CommandAction[] | undefined;
    /** Include built-in quick actions (Toggle theme, Copy page URL, Switch locale). Defaults to `true`. */
    readonly enableBuiltinActions?: boolean | undefined;
    /** Debounce delay in milliseconds before querying `searchClient`. Set to `0` to disable. Defaults to `150`. */
    readonly debounceMs?: number | undefined;
    readonly slots?: SearchDialogSlots | undefined;
}

function extendSearchSlotData<T extends object>(
    base: SearchDialogSlotData,
    extra: T,
): SearchDialogSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as SearchDialogSlotData & T;
}

export function SearchDialogLoading(
    props: SearchDialogLoadingProps,
): JSX.Element {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);

    return (
        <li class={(props.classes ?? classes()).loading}>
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
    );
}

export function SearchDialogEmpty(props: SearchDialogEmptyProps): JSX.Element {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);

    return (
        <li class={(props.classes ?? classes()).empty}>
            <Text as="span" textStyle="bodyMedium">
                {props.query.trim()
                    ? "No results found."
                    : "Type to search documentation."}
            </Text>
        </li>
    );
}

export function SearchDialogHitItem(
    props: SearchDialogHitItemProps,
): JSX.Element {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <li role="option" aria-selected={props.active ? "true" : "false"}>
            <button
                type="button"
                class={resolved().item}
                data-active={props.active ? "true" : undefined}
                data-selected={props.active ? "" : undefined}
                aria-current={props.active ? "true" : undefined}
                onClick={props.onSelect}
            >
                <Text
                    as="div"
                    textStyle="titleSmall"
                    class={resolved().itemTitle}
                >
                    {props.hit.title}
                </Text>
                <Text
                    as="div"
                    textStyle="bodySmall"
                    class={resolved().itemSnippet}
                >
                    {props.hit.content}
                </Text>
            </button>
        </li>
    );
}

export function SearchDialogActionItem(
    props: SearchDialogActionItemProps,
): JSX.Element {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const resolved = () => props.classes ?? classes();

    return (
        <li role="option" aria-selected={props.active ? "true" : "false"}>
            <button
                type="button"
                class={resolved().item}
                data-active={props.active ? "true" : undefined}
                data-selected={props.active ? "" : undefined}
                aria-current={props.active ? "true" : undefined}
                onClick={props.onSelect}
            >
                <Text
                    as="div"
                    textStyle="titleSmall"
                    class={resolved().itemTitle}
                >
                    {props.action.title}
                </Text>
                <Show when={props.action.description}>
                    <Text
                        as="div"
                        textStyle="bodySmall"
                        class={resolved().itemSnippet}
                    >
                        {props.action.description}
                    </Text>
                </Show>
            </button>
        </li>
    );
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
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    const clearDebounce = () => {
        if (debounceTimer !== undefined) {
            clearTimeout(debounceTimer);
            debounceTimer = undefined;
        }
    };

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
            return () => {
                clearDebounce();
                window.removeEventListener("keydown", onKeyDown);
            };
        },
    );

    const executeSearch = async (requestId: number, text: string) => {
        const client = ctx.searchClient();
        if (!client || !text.trim()) {
            if (requestId === searchRequestId) {
                setHits([]);
                setSearching(false);
            }
            return;
        }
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

    const runSearch = (text: string) => {
        clearDebounce();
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
        const debounceMs = Math.max(
            0,
            props.debounceMs ?? DEFAULT_SEARCH_DEBOUNCE_MS,
        );
        if (debounceMs === 0) {
            void executeSearch(requestId, text);
            return;
        }
        debounceTimer = setTimeout(() => {
            debounceTimer = undefined;
            void executeSearch(requestId, text);
        }, debounceMs);
    };

    const selectEntry = (entry: PaletteEntry) => {
        clearDebounce();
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

    const slotData: SearchDialogSlotData = {
        get query() {
            return query();
        },
        setQuery: (next) => {
            runSearch(next);
        },
        get hits() {
            return hits();
        },
        get actions() {
            return filteredActions();
        },
        get searching() {
            return searching();
        },
        get activeIndex() {
            return activeIndex();
        },
        get open() {
            return ctx.searchOpen();
        },
        setOpen: ctx.setSearchOpen,
        get classes() {
            return slots();
        },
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
                                    runSearch(details.value);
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
                                    {props.slots?.loading ? (
                                        props.slots.loading(slotData)
                                    ) : (
                                        <SearchDialogLoading
                                            classes={slots()}
                                        />
                                    )}
                                </Show>
                                <Show
                                    when={
                                        hits().length > 0 ||
                                        filteredActions().length > 0
                                    }
                                    fallback={
                                        <Show when={!searching()}>
                                            {props.slots?.empty ? (
                                                props.slots.empty(slotData)
                                            ) : (
                                                <SearchDialogEmpty
                                                    query={query()}
                                                    classes={slots()}
                                                />
                                            )}
                                        </Show>
                                    }
                                >
                                    <For each={hits()}>
                                        {(hit, idx) => {
                                            const onSelect = () =>
                                                selectEntry({
                                                    kind: "hit",
                                                    id: `hit:${hit.id}`,
                                                    hit,
                                                });
                                            return props.slots?.hit ? (
                                                props.slots.hit(
                                                    extendSearchSlotData(
                                                        slotData,
                                                        {
                                                            hit,
                                                            get index() {
                                                                return idx();
                                                            },
                                                            get active() {
                                                                return (
                                                                    idx() ===
                                                                    activeIndex()
                                                                );
                                                            },
                                                            onSelect,
                                                        },
                                                    ),
                                                )
                                            ) : (
                                                <SearchDialogHitItem
                                                    hit={hit}
                                                    active={
                                                        idx() === activeIndex()
                                                    }
                                                    onSelect={onSelect}
                                                    classes={slots()}
                                                />
                                            );
                                        }}
                                    </For>
                                    <For each={filteredActions()}>
                                        {(action, idx) => {
                                            const entryIndex = () =>
                                                hits().length + idx();
                                            const onSelect = () =>
                                                selectEntry({
                                                    kind: "action",
                                                    id: `action:${action.id}`,
                                                    action,
                                                });
                                            return props.slots?.action ? (
                                                props.slots.action(
                                                    extendSearchSlotData(
                                                        slotData,
                                                        {
                                                            action,
                                                            get index() {
                                                                return entryIndex();
                                                            },
                                                            get active() {
                                                                return (
                                                                    entryIndex() ===
                                                                    activeIndex()
                                                                );
                                                            },
                                                            onSelect,
                                                        },
                                                    ),
                                                )
                                            ) : (
                                                <SearchDialogActionItem
                                                    action={action}
                                                    active={
                                                        entryIndex() ===
                                                        activeIndex()
                                                    }
                                                    onSelect={onSelect}
                                                    classes={slots()}
                                                />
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
