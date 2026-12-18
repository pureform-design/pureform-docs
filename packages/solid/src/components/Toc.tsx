import type { TocEntry } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, Show } from "solid-js";

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string | undefined;
}

export function Toc(props: TocProps): JSX.Element {
    const tokens = useMdxTokens();
    const [activeId, setActiveId] = createSignal<string | undefined>(
        props.items[0]?.id,
    );

    createEffect(
        () => props.items,
        (items) => {
            if (
                typeof window === "undefined" ||
                typeof IntersectionObserver === "undefined" ||
                items.length === 0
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
                { rootMargin: "0px 0px -75% 0px", threshold: 0.1 },
            );

            for (const item of items) {
                const el = document.getElementById(item.id);
                if (el) observer.observe(el);
            }

            return () => observer.disconnect();
        },
    );

    return (
        <Show when={props.items.length > 0}>
            <aside
                aria-label="Table of contents"
                style={{
                    width: "14rem",
                    "flex-shrink": 0,
                    padding: "1rem 0.75rem",
                    "font-size": "0.8125rem",
                }}
            >
                <div
                    style={{
                        "font-weight": "600",
                        "margin-bottom": "0.5rem",
                        color: tokens().onSurface,
                    }}
                >
                    {props.title ?? "On this page"}
                </div>
                <ul
                    style={{
                        "list-style": "none",
                        margin: 0,
                        padding: 0,
                        display: "flex",
                        "flex-direction": "column",
                        gap: "0.375rem",
                    }}
                >
                    <For each={props.items}>
                        {(item) => {
                            const isActive = () => activeId() === item.id;
                            return (
                                <li
                                    style={{
                                        "padding-left": `${Math.max(0, item.depth - 2) * 0.75}rem`,
                                    }}
                                >
                                    <a
                                        href={`#${item.id}`}
                                        aria-current={
                                            isActive() ? "location" : undefined
                                        }
                                        style={{
                                            color: isActive()
                                                ? tokens().primary
                                                : tokens().onSurfaceVariant,
                                            "font-weight": isActive()
                                                ? "600"
                                                : "400",
                                            "text-decoration": "none",
                                        }}
                                    >
                                        {item.title}
                                    </a>
                                </li>
                            );
                        }}
                    </For>
                </ul>
            </aside>
        </Show>
    );
}
