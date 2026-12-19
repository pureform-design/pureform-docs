"use client";

import type { SearchHit } from "@pureform-docs/core";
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
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Search documentation"
            className={slots.backdrop}
            onClick={(e) => {
                if (e.target === e.currentTarget) {
                    ctx.setSearchOpen(false);
                }
            }}
        >
            <div className={slots.panel}>
                <input
                    type="search"
                    className={slots.input}
                    value={query}
                    onChange={(e) => setQuery(e.currentTarget.value)}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setActiveIndex((i) =>
                                Math.min(i + 1, Math.max(0, hits.length - 1)),
                            );
                        } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setActiveIndex((i) => Math.max(0, i - 1));
                        } else if (e.key === "Enter") {
                            const hit = hits[activeIndex];
                            if (hit) {
                                e.preventDefault();
                                selectHit(hit);
                            }
                        }
                    }}
                    placeholder={props.placeholder ?? "Search documentation..."}
                    autoFocus
                />
                <ul role="listbox" className={slots.results}>
                    {hits.length === 0 ? (
                        <li className={slots.empty}>
                            {query.trim()
                                ? "No results found."
                                : "Type to search documentation."}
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
                                        idx === activeIndex ? "true" : undefined
                                    }
                                    aria-current={
                                        idx === activeIndex ? "true" : undefined
                                    }
                                    onClick={() => selectHit(hit)}
                                >
                                    <span className={slots.itemTitle}>
                                        {hit.title}
                                    </span>
                                    {hit.content ? (
                                        <span className={slots.itemSnippet}>
                                            {hit.content}
                                        </span>
                                    ) : null}
                                </button>
                            </li>
                        ))
                    )}
                </ul>
            </div>
        </div>
    );
}
