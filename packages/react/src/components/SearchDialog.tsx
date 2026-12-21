"use client";

import {
    getNormalizedVersions,
    switchVersionUrl,
    type CommandAction,
    type SearchHit,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Dialog } from "@pureform/react/dialog";
import { SearchBar } from "@pureform/react/search-bar";
import { Text } from "@pureform/react/text";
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

function matchesAction(action: CommandAction, query: string): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    if (action.title.toLowerCase().includes(q)) return true;
    if (action.description?.toLowerCase().includes(q)) return true;
    if (action.keywords?.some((kw) => kw.toLowerCase().includes(q))) {
        return true;
    }
    return false;
}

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
    const [activeIndex, setActiveIndex] = useState(0);

    const builtinActions = useMemo<readonly CommandAction[]>(() => {
        if (props.enableBuiltinActions === false) return [];
        const isDark =
            typeof document !== "undefined" &&
            document.documentElement.classList.contains("dark");
        const list: CommandAction[] = [
            {
                id: "builtin:toggle-theme",
                title: isDark
                    ? "Switch to light theme"
                    : "Switch to dark theme",
                description: "Toggle color scheme",
                keywords: ["theme", "dark", "light", "mode"],
                group: "Actions",
                onSelect: () => {
                    if (typeof document === "undefined") return;
                    const nextDark =
                        !document.documentElement.classList.contains("dark");
                    document.documentElement.classList.toggle("dark", nextDark);
                    document.documentElement.classList.toggle(
                        "light",
                        !nextDark,
                    );
                    try {
                        window.localStorage.setItem(
                            "pureform-docs-theme",
                            nextDark ? "dark" : "light",
                        );
                    } catch {
                        // Ignore storage failures
                    }
                },
            },
            {
                id: "builtin:copy-url",
                title: "Copy current page URL",
                description: "Copy link to clipboard",
                keywords: ["copy", "link", "url", "share"],
                group: "Actions",
                onSelect: () => {
                    if (
                        typeof window !== "undefined" &&
                        typeof navigator !== "undefined" &&
                        navigator.clipboard
                    ) {
                        void navigator.clipboard.writeText(
                            window.location.href,
                        );
                    }
                },
            },
        ];

        const langs = ctx.i18n?.languages ?? [];
        if (langs.length > 1) {
            for (const lang of langs) {
                if (lang === ctx.locale) continue;
                list.push({
                    id: `builtin:locale:${lang}`,
                    title: `Switch language to ${lang}`,
                    keywords: ["language", "locale", "i18n", lang],
                    group: "Actions",
                    onSelect: () => {
                        navigate(`/${lang}`);
                    },
                });
            }
        }

        const versionsConfig = ctx.versions;
        const versionList = getNormalizedVersions(versionsConfig);
        if (versionsConfig && versionList.length > 1) {
            const currentVer = ctx.version ?? versionsConfig.defaultVersion;
            for (const ver of versionList) {
                if (ver.id === currentVer) continue;
                const label = ver.label ?? ver.id;
                list.push({
                    id: `builtin:version:${ver.id}`,
                    title: `Switch version to ${label}`,
                    keywords: ["version", "release", ver.id, label],
                    group: "Actions",
                    onSelect: () => {
                        if (ctx.onVersionChange) {
                            ctx.onVersionChange(ver.id);
                        } else {
                            navigate(
                                switchVersionUrl(pathname(), ver.id, {
                                    baseUrl: ctx.baseUrl,
                                    i18n: ctx.i18n,
                                    locale: ctx.locale,
                                    versions: versionsConfig,
                                }),
                            );
                        }
                    },
                });
            }
        }

        return list;
    }, [
        props.enableBuiltinActions,
        ctx.i18n,
        ctx.locale,
        ctx.versions,
        ctx.version,
        ctx.baseUrl,
        ctx.onVersionChange,
        navigate,
        pathname,
    ]);

    const filteredActions = useMemo(() => {
        const all = [...(props.actions ?? []), ...builtinActions];
        return all.filter((action) => matchesAction(action, query));
    }, [props.actions, builtinActions, query]);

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
            return;
        }
        let cancelled = false;
        void Promise.resolve(
            ctx.searchClient.search({
                ...ctx.searchOptions,
                query,
                ...(ctx.locale !== undefined ? { locale: ctx.locale } : {}),
            }),
        ).then((results) => {
            if (!cancelled) {
                setHits(results);
                setActiveIndex(0);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [
        ctx.searchOpen,
        ctx.searchClient,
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
                                            Math.min(
                                                i + 1,
                                                Math.max(0, entries.length - 1),
                                            ),
                                        );
                                    } else if (e.key === "ArrowUp") {
                                        e.preventDefault();
                                        setActiveIndex((i) =>
                                            Math.max(0, i - 1),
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
                            {entries.length === 0 ? (
                                <li className={slots.empty}>
                                    <Text as="span" textStyle="bodyMedium">
                                        {query.trim()
                                            ? "No results found."
                                            : "Type to search documentation."}
                                    </Text>
                                </li>
                            ) : (
                                entries.map((entry, idx) => {
                                    const title =
                                        entry.kind === "hit"
                                            ? entry.hit.title
                                            : entry.action.title;
                                    const snippet =
                                        entry.kind === "hit"
                                            ? entry.hit.content
                                            : entry.action.description;
                                    return (
                                        <li
                                            key={entry.id}
                                            role="option"
                                            aria-selected={idx === activeIndex}
                                        >
                                            <button
                                                type="button"
                                                className={slots.item}
                                                data-active={
                                                    idx === activeIndex
                                                        ? "true"
                                                        : undefined
                                                }
                                                data-selected={
                                                    idx === activeIndex
                                                        ? ""
                                                        : undefined
                                                }
                                                aria-current={
                                                    idx === activeIndex
                                                        ? "true"
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    selectEntry(entry)
                                                }
                                            >
                                                <Text
                                                    as="span"
                                                    textStyle="titleSmall"
                                                    className={slots.itemTitle}
                                                >
                                                    {title}
                                                </Text>
                                                {snippet ? (
                                                    <Text
                                                        as="span"
                                                        textStyle="bodySmall"
                                                        className={
                                                            slots.itemSnippet
                                                        }
                                                    >
                                                        {snippet}
                                                    </Text>
                                                ) : null}
                                            </button>
                                        </li>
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
