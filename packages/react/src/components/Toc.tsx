"use client";

import type { TocEntry } from "@pureform-docs/core";
import { useEffect, useState, type ReactNode } from "react";

import { useDocsSlots } from "../styling.js";

const TOC_SLOTS = {
    root: "pf-docs-toc",
    title: "pf-docs-toc-title",
    list: "pf-docs-toc-list",
    link: "pf-docs-toc-link",
} as const;

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string;
}

/**
 * Right-rail Table of Contents with IntersectionObserver scroll-spy.
 */
export function Toc(props: TocProps): ReactNode {
    const slots = useDocsSlots("docsToc", TOC_SLOTS);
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
        <aside aria-label="Table of contents" className={slots.root}>
            <div className={slots.title}>{props.title ?? "On this page"}</div>
            <ul className={slots.list}>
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
                                className={slots.link}
                                data-active={isActive ? "true" : undefined}
                                aria-current={isActive ? "location" : undefined}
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
