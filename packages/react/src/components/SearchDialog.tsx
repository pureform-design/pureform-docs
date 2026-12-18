"use client";

import type { SearchHit } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";

export interface SearchDialogProps {
    readonly placeholder?: string;
}

/**
 * Keyboard-accessible (`Cmd+K` / `Ctrl+K`) search modal wired to `DocsProvider`'s `searchClient`.
 */
export function SearchDialog(props: SearchDialogProps): ReactNode {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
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
            onClick={(e) => {
                if (e.target === e.currentTarget) {
                    ctx.setSearchOpen(false);
                }
            }}
            style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.5)",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: "10vh",
                zIndex: 50,
            }}
        >
            <div
                style={{
                    width: "min(36rem, 92vw)",
                    background: tokens.surface,
                    color: tokens.onSurface,
                    border: `1px solid ${tokens.outlineVariant}`,
                    borderRadius: "0.75rem",
                    overflow: "hidden",
                    boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        borderBottom: `1px solid ${tokens.outlineVariant}`,
                        padding: "0.75rem 1rem",
                        gap: "0.5rem",
                    }}
                >
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.currentTarget.value)}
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
                                setActiveIndex((i) => Math.max(0, i - 1));
                            } else if (e.key === "Enter") {
                                const hit = hits[activeIndex];
                                if (hit) {
                                    e.preventDefault();
                                    selectHit(hit);
                                }
                            }
                        }}
                        placeholder={
                            props.placeholder ?? "Search documentation..."
                        }
                        autoFocus
                        style={{
                            flex: 1,
                            background: "transparent",
                            border: "none",
                            outline: "none",
                            color: tokens.onSurface,
                            fontSize: "0.9375rem",
                        }}
                    />
                    <button
                        type="button"
                        onClick={() => ctx.setSearchOpen(false)}
                        aria-label="Close search"
                        style={{
                            background: "none",
                            border: `1px solid ${tokens.outlineVariant}`,
                            borderRadius: "0.375rem",
                            color: tokens.onSurfaceVariant,
                            padding: "0.125rem 0.375rem",
                            fontSize: "0.75rem",
                            cursor: "pointer",
                        }}
                    >
                        Esc
                    </button>
                </div>
                <ul
                    role="listbox"
                    style={{
                        listStyle: "none",
                        margin: 0,
                        padding: "0.5rem",
                        maxHeight: "20rem",
                        overflowY: "auto",
                    }}
                >
                    {hits.length === 0 ? (
                        <li
                            style={{
                                padding: "1rem",
                                textAlign: "center",
                                color: tokens.onSurfaceVariant,
                                fontSize: "0.875rem",
                            }}
                        >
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
                                    onClick={() => selectHit(hit)}
                                    style={{
                                        width: "100%",
                                        textAlign: "left",
                                        padding: "0.5rem 0.75rem",
                                        borderRadius: "0.375rem",
                                        border: "none",
                                        background:
                                            idx === activeIndex
                                                ? tokens.surfaceContainerHigh
                                                : "transparent",
                                        color: tokens.onSurface,
                                        cursor: "pointer",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "0.125rem",
                                    }}
                                >
                                    <span style={{ fontWeight: 600 }}>
                                        {hit.title}
                                    </span>
                                    {hit.content ? (
                                        <span
                                            style={{
                                                fontSize: "0.8125rem",
                                                color: tokens.onSurfaceVariant,
                                            }}
                                        >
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
