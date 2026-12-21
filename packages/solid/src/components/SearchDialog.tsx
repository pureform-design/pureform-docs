import {
    getNormalizedVersions,
    switchVersionUrl,
    type CommandAction,
    type SearchHit,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Dialog } from "@pureform/solid/dialog";
import { SearchBar } from "@pureform/solid/search-bar";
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

export function SearchDialog(props: SearchDialogProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const navigate = ctx.adapter.useNavigate();
    const pathname = ctx.adapter.usePathname();

    const [query, setQuery] = createSignal("");
    const [hits, setHits] = createSignal<readonly SearchHit[]>([]);
    const [activeIndex, setActiveIndex] = createSignal(0);

    const builtinActions = createMemo<readonly CommandAction[]>(() => {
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

        const langs = ctx.languages();
        if (langs.length > 1) {
            for (const lang of langs) {
                if (lang === ctx.locale()) continue;
                list.push({
                    id: `builtin:locale:${lang}`,
                    title: `Switch language to ${lang}`,
                    keywords: ["language", "locale", "i18n", lang],
                    group: "Actions",
                    onSelect: () => {
                        ctx.onLocaleChange(lang);
                    },
                });
            }
        }

        const versionsConfig = ctx.versions();
        const versionList = getNormalizedVersions(versionsConfig);
        if (versionsConfig && versionList.length > 1) {
            const currentVer = ctx.version() ?? versionsConfig.defaultVersion;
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
                                    baseUrl: ctx.baseUrl(),
                                    i18n: ctx.i18n(),
                                    locale: ctx.locale(),
                                    versions: versionsConfig,
                                }),
                            );
                        }
                    },
                });
            }
        }

        return list;
    });

    const filteredActions = createMemo<readonly CommandAction[]>(() => {
        const all = [...(props.actions ?? []), ...builtinActions()];
        return all.filter((action) => matchesAction(action, query()));
    });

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

    const selectEntry = (entry: PaletteEntry) => {
        ctx.setSearchOpen(false);
        setQuery("");
        setHits([]);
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
                                        hits().length > 0 ||
                                        filteredActions().length > 0
                                    }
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
