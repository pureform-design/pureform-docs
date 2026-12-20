"use client";

import type { SearchHit } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Dialog } from "@pureform/react/dialog";
import { SearchBar } from "@pureform/react/search-bar";
import { Text } from "@pureform/react/text";
import { Search } from "lucide";
import { useCallback, useEffect, useState, type ReactNode } from "react";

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
    readonly placeholder?: string;
}

/**
 * Keyboard-accessible (`Cmd+K` / `Ctrl+K`) search modal wired to `DocsProvider`'s `searchClient`.
 */
export function SearchDialog(props: SearchDialogProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsSearchDialog", SEARCH_DIALOG_SLOTS);
    const navigate = ctx.adapter.useNavigate();
    const [query, setQuery] = useState("");
    const [hits, setHits] = useState<readonly SearchHit[]>([]);
    const [activeIndex, setActiveIndex] = useState(0);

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
        if (!ctx.searchOpen || !ctx.searchClient) {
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

    const selectHit = useCallback(
        (hit: SearchHit) => {
            ctx.setSearchOpen(false);
            setQuery("");
            navigate(hit.url);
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
                                props.placeholder ?? "Search documentation..."
                            }
                            onValueChange={(details) => setQuery(details.value)}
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
                                                Math.max(0, hits.length - 1),
                                            ),
                                        );
                                    } else if (e.key === "ArrowUp") {
                                        e.preventDefault();
                                        setActiveIndex((i) =>
                                            Math.max(0, i - 1),
                                        );
                                    } else if (e.key === "Enter") {
                                        const hit = hits[activeIndex];
                                        if (hit) {
                                            e.preventDefault();
                                            selectHit(hit);
                                        }
                                    }
                                }}
                                autoFocus
                            />
                        </SearchBar.Root>
                        <ul role="listbox" className={slots.results}>
                            {hits.length === 0 ? (
                                <li className={slots.empty}>
                                    <Text as="span" textStyle="bodyMedium">
                                        {query.trim()
                                            ? "No results found."
                                            : "Type to search documentation."}
                                    </Text>
                                </li>
                            ) : (
                                hits.map((hit, idx) => (
                                    <li
                                        key={hit.id}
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
                                            aria-current={
                                                idx === activeIndex
                                                    ? "true"
                                                    : undefined
                                            }
                                            onClick={() => selectHit(hit)}
                                        >
                                            <Text
                                                as="span"
                                                textStyle="titleSmall"
                                                className={slots.itemTitle}
                                            >
                                                {hit.title}
                                            </Text>
                                            {hit.content ? (
                                                <Text
                                                    as="span"
                                                    textStyle="bodySmall"
                                                    className={
                                                        slots.itemSnippet
                                                    }
                                                >
                                                    {hit.content}
                                                </Text>
                                            ) : null}
                                        </button>
                                    </li>
                                ))
                            )}
                        </ul>
                    </Dialog.Body>
                </Dialog.Content>
            </Dialog.Positioner>
        </Dialog.Root>
    );
}
