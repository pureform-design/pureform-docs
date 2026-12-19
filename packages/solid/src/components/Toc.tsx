import type { TocEntry } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, Show } from "solid-js";

import { useDocsSlots } from "../styling.js";

const TOC_SLOTS = {
    root: "pf-docs-toc",
    title: "pf-docs-toc-title",
    list: "pf-docs-toc-list",
    link: "pf-docs-toc-link",
} as const;

export interface TocProps {
    readonly items: readonly TocEntry[];
    readonly title?: string | undefined;
}

export function Toc(props: TocProps): JSX.Element {
    const slots = useDocsSlots("docsToc", TOC_SLOTS);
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
            <aside aria-label="Table of contents" class={slots().root}>
                <div class={slots().title}>{props.title ?? "On this page"}</div>
                <ul class={slots().list}>
                    <For each={props.items}>
                        {(item) => {
                            const isActive = () => activeId() === item.id;
                            return (
                                <li
                                    style={{
                                        "padding-left": `${Math.max(0, item.depth - 2) * 0.75 + 0.75}rem`,
                                    }}
                                >
                                    <a
                                        href={`#${item.id}`}
                                        class={slots().link}
                                        data-active={
                                            isActive() ? "true" : undefined
                                        }
                                        aria-current={
                                            isActive() ? "location" : undefined
                                        }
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
