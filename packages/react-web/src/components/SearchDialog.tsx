"use client";

import {
    buildBuiltinCommandActions,
    filterCommandActions,
    stepPaletteIndex,
    type CommandAction,
    type SearchHit,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Dialog } from "@pureform/react-web/dialog";
import { SearchBar } from "@pureform/react-web/search-bar";
import { Skeleton } from "@pureform/react-web/skeleton";
import { Text } from "@pureform/react-web/text";
import { Search } from "lucide";
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";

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
    readonly loading?: ((props: SearchDialogSlotData) => ReactNode) | undefined;
    readonly empty?: ((props: SearchDialogSlotData) => ReactNode) | undefined;
    readonly hit?: ((props: SearchDialogHitSlotProps) => ReactNode) | undefined;
    readonly action?:
        | ((props: SearchDialogActionSlotProps) => ReactNode)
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

export function SearchDialogLoading(
    props: SearchDialogLoadingProps,
): ReactNode {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);

    return (
        <li className={(props.classes ?? classes).loading}>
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

export function SearchDialogEmpty(props: SearchDialogEmptyProps): ReactNode {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);

    return (
        <li className={(props.classes ?? classes).empty}>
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
): ReactNode {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <li role="option" aria-selected={props.active}>
            <button
                type="button"
                className={resolved.item}
                data-active={props.active ? "true" : undefined}
                data-selected={props.active ? "" : undefined}
                aria-current={props.active ? "true" : undefined}
                onClick={props.onSelect}
            >
                <Text
                    as="span"
                    textStyle="titleSmall"
                    className={resolved.itemTitle}
                >
                    {props.hit.title}
                </Text>
                {props.hit.content ? (
                    <Text
                        as="span"
                        textStyle="bodySmall"
                        className={resolved.itemSnippet}
                    >
                        {props.hit.content}
                    </Text>
                ) : null}
            </button>
        </li>
    );
}

export function SearchDialogActionItem(
    props: SearchDialogActionItemProps,
): ReactNode {
    const classes = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const resolved = props.classes ?? classes;

    return (
        <li role="option" aria-selected={props.active}>
            <button
                type="button"
                className={resolved.item}
                data-active={props.active ? "true" : undefined}
                data-selected={props.active ? "" : undefined}
                aria-current={props.active ? "true" : undefined}
                onClick={props.onSelect}
            >
                <Text
                    as="span"
                    textStyle="titleSmall"
                    className={resolved.itemTitle}
                >
                    {props.action.title}
                </Text>
                {props.action.description ? (
                    <Text
                        as="span"
                        textStyle="bodySmall"
                        className={resolved.itemSnippet}
                    >
                        {props.action.description}
                    </Text>
                ) : null}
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

/**
 * Keyboard-accessible (`Cmd+K` / `Ctrl+K`) search & command palette wired to `DocsProvider`.
 */
export function SearchDialog(props: SearchDialogProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const navigate = ctx.adapter.useNavigate();
    const pathname = ctx.adapter.usePathname();
    const [query, setQuery] = useState("");
    const [hits, setHits] = useState<readonly SearchHit[]>([]);
    const [searching, setSearching] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);

    const builtinActions = useMemo<readonly CommandAction[]>(
        () =>
            buildBuiltinCommandActions({
                enabled: props.enableBuiltinActions,
                i18n: ctx.i18n,
                locale: ctx.locale,
                baseUrl: ctx.baseUrl,
                versions: ctx.versions,
                version: ctx.version,
                onVersionChange: ctx.onVersionChange,
                getPathname: pathname,
                navigate,
            }),
        [
            props.enableBuiltinActions,
            ctx.i18n,
            ctx.locale,
            ctx.baseUrl,
            ctx.versions,
            ctx.version,
            ctx.onVersionChange,
            pathname,
            navigate,
        ],
    );

    const filteredActions = useMemo(
        () =>
            filterCommandActions(
                [...(props.actions ?? []), ...builtinActions],
                query,
            ),
        [props.actions, builtinActions, query],
    );

    const entries = useMemo<readonly PaletteEntry[]>(() => {
        const list: PaletteEntry[] = [];
        for (const hit of hits) {
            list.push({ kind: "hit", id: `hit:${hit.id}`, hit });
        }
        for (const action of filteredActions) {
            list.push({ kind: "action", id: `action:${action.id}`, action });
        }
        return list;
    }, [hits, filteredActions]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === "k"
            ) {
                event.preventDefault();
                ctx.setSearchOpen(!ctx.searchOpen);
            } else if (event.key === "Escape" && ctx.searchOpen) {
                ctx.setSearchOpen(false);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [ctx]);

    useEffect(() => {
        if (!ctx.searchOpen || !ctx.searchClient || !query.trim()) {
            setHits([]);
            setSearching(false);
            return;
        }
        let cancelled = false;
        setSearching(true);

        const execute = () => {
            if (!ctx.searchClient) return;
            void Promise.resolve(
                ctx.searchClient.search({
                    ...ctx.searchOptions,
                    query,
                    ...(ctx.locale !== undefined ? { locale: ctx.locale } : {}),
                }),
            )
                .then((results) => {
                    if (!cancelled) {
                        setHits(results);
                        setActiveIndex(0);
                    }
                })
                .finally(() => {
                    if (!cancelled) {
                        setSearching(false);
                    }
                });
        };

        const debounceMs = Math.max(
            0,
            props.debounceMs ?? DEFAULT_SEARCH_DEBOUNCE_MS,
        );
        if (debounceMs === 0) {
            execute();
            return () => {
                cancelled = true;
            };
        }

        const timer = setTimeout(execute, debounceMs);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [
        ctx.searchOpen,
        ctx.searchClient,
        props.debounceMs,
        ctx.searchOptions,
        ctx.locale,
        query,
    ]);

    const selectEntry = useCallback(
        (entry: PaletteEntry) => {
            ctx.setSearchOpen(false);
            setQuery("");
            if (entry.kind === "hit") {
                navigate(entry.hit.url);
            } else {
                void entry.action.onSelect();
            }
        },
        [ctx, navigate],
    );

    if (!ctx.searchOpen) return null;

    const slotData: SearchDialogSlotData = {
        query,
        setQuery: (next) => {
            setQuery(next);
            setActiveIndex(0);
        },
        hits,
        actions: filteredActions,
        searching,
        activeIndex,
        open: ctx.searchOpen,
        setOpen: ctx.setSearchOpen,
        classes: slots,
    };

    return (
        <Dialog.Root
            open={ctx.searchOpen}
            scrollable={false}
            onOpenChange={(details) => ctx.setSearchOpen(details.open)}
        >
            <Dialog.Backdrop className={slots.backdrop} />
            <Dialog.Positioner>
                <Dialog.Content
                    aria-label="Search documentation"
                    className={slots.panel}
                >
                    <Dialog.Body>
                        <SearchBar.Root
                            value={query}
                            placeholder={
                                props.placeholder ??
                                "Search docs or run a command…"
                            }
                            onValueChange={(details) => {
                                setQuery(details.value);
                                setActiveIndex(0);
                            }}
                        >
                            <SearchBar.Leading>
                                <LucideIcon icon={Search} />
                            </SearchBar.Leading>
                            <SearchBar.Input
                                className={slots.input}
                                aria-label="Search documentation"
                                onKeyDown={(e) => {
                                    if (e.key === "ArrowDown") {
                                        e.preventDefault();
                                        setActiveIndex((i) =>
                                            stepPaletteIndex(
                                                i,
                                                1,
                                                entries.length,
                                            ),
                                        );
                                    } else if (e.key === "ArrowUp") {
                                        e.preventDefault();
                                        setActiveIndex((i) =>
                                            stepPaletteIndex(
                                                i,
                                                -1,
                                                entries.length,
                                            ),
                                        );
                                    } else if (e.key === "Enter") {
                                        const entry = entries[activeIndex];
                                        if (entry) {
                                            e.preventDefault();
                                            selectEntry(entry);
                                        }
                                    }
                                }}
                                autoFocus
                            />
                        </SearchBar.Root>
                        <ul role="listbox" className={slots.results}>
                            {searching && entries.length === 0 ? (
                                props.slots?.loading ? (
                                    props.slots.loading(slotData)
                                ) : (
                                    <SearchDialogLoading classes={slots} />
                                )
                            ) : entries.length === 0 ? (
                                props.slots?.empty ? (
                                    props.slots.empty(slotData)
                                ) : (
                                    <SearchDialogEmpty
                                        query={query}
                                        classes={slots}
                                    />
                                )
                            ) : (
                                entries.map((entry, idx) => {
                                    const active = idx === activeIndex;
                                    const onSelect = () => selectEntry(entry);
                                    if (entry.kind === "hit") {
                                        return props.slots?.hit ? (
                                            props.slots.hit({
                                                ...slotData,
                                                hit: entry.hit,
                                                index: idx,
                                                active,
                                                onSelect,
                                            })
                                        ) : (
                                            <SearchDialogHitItem
                                                key={entry.id}
                                                hit={entry.hit}
                                                active={active}
                                                onSelect={onSelect}
                                                classes={slots}
                                            />
                                        );
                                    }
                                    return props.slots?.action ? (
                                        props.slots.action({
                                            ...slotData,
                                            action: entry.action,
                                            index: idx,
                                            active,
                                            onSelect,
                                        })
                                    ) : (
                                        <SearchDialogActionItem
                                            key={entry.id}
                                            action={entry.action}
                                            active={active}
                                            onSelect={onSelect}
                                            classes={slots}
                                        />
                                    );
                                })
                            )}
                        </ul>
                    </Dialog.Body>
                </Dialog.Content>
            </Dialog.Positioner>
        </Dialog.Root>
    );
}
