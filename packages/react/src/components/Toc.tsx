"use client";

import type { TocEntry } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
import { useEffect, useState, type ReactNode } from "react";

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string;
}

/**
 * Right-rail Table of Contents with IntersectionObserver scroll-spy.
 */
export function Toc(props: TocProps): ReactNode {
    const tokens = useMdxTokens();
    const [activeId, setActiveId] = useState<string | undefined>(undefined);

    useEffect(() => {
        if (
            props.items.length === 0 ||
            typeof document === "undefined" ||
            typeof IntersectionObserver === "undefined"
        ) {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        setActiveId(entry.target.id);
                        break;
                    }
                }
            },
            { rootMargin: "-80px 0px -70% 0px" },
        );

        for (const item of props.items) {
            const el = document.getElementById(item.id);
            if (el) observer.observe(el);
        }

        return () => observer.disconnect();
    }, [props.items]);

    if (props.items.length === 0) return null;

    return (
        <aside
            aria-label="Table of contents"
            style={{
                width: "14rem",
                flexShrink: 0,
                padding: "1.5rem 1rem",
                fontSize: "0.8125rem",
            }}
        >
            <div
                style={{
                    fontWeight: 600,
                    marginBottom: "0.5rem",
                    color: tokens.onSurface,
                }}
            >
                {props.title ?? "On this page"}
            </div>
            <ul
                style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.375rem",
                    borderLeft: `1px solid ${tokens.outlineVariant}`,
                }}
            >
                {props.items.map((entry) => {
                    const isActive = activeId === entry.id;
                    return (
                        <li
                            key={entry.id}
                            style={{
                                paddingLeft: `${0.75 + Math.max(0, entry.depth - 2) * 0.625}rem`,
                            }}
                        >
                            <a
                                href={`#${entry.id}`}
                                aria-current={isActive ? "location" : undefined}
                                style={{
                                    color: isActive
                                        ? tokens.primary
                                        : tokens.onSurfaceVariant,
                                    fontWeight: isActive ? 600 : 400,
                                    textDecoration: "none",
                                }}
                            >
                                {entry.title}
                            </a>
                        </li>
                    );
                })}
            </ul>
        </aside>
    );
}
