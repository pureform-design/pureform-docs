import { findBreadcrumbs } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import type { JSX } from "@solidjs/web";
import { ChevronRight } from "lucide";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const BREADCRUMBS_SLOTS = {
    root: "pf-docs-breadcrumbs",
    link: "pf-docs-breadcrumbs-link",
    current: "pf-docs-breadcrumbs-current",
    separator: "pf-docs-breadcrumbs-separator",
} as const;

export interface BreadcrumbsProps {
    readonly url?: string | undefined;
}

export function Breadcrumbs(props: BreadcrumbsProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsBreadcrumbs", BREADCRUMBS_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const items = createMemo(() =>
        findBreadcrumbs(ctx.tree(), props.url ?? pathname()),
    );

    return (
        <Show when={items().length > 1}>
            <nav aria-label="Breadcrumb" class={slots().root}>
                <For each={items()} keyed={false}>
                    {(item, idx) => (
                        <>
                            <Show when={idx > 0}>
                                <span
                                    aria-hidden="true"
                                    class={slots().separator}
                                >
                                    <LucideIcon icon={ChevronRight} size={14} />
                                </span>
                            </Show>
                            <Show
                                when={
                                    idx < items().length - 1
                                        ? item().url
                                        : undefined
                                }
                                fallback={
                                    <span
                                        class={slots().current}
                                        data-current={
                                            idx === items().length - 1
                                                ? "true"
                                                : undefined
                                        }
                                    >
                                        {item().name}
                                    </span>
                                }
                            >
                                {(url) => (
                                    <Link href={url()} class={slots().link}>
                                        {item().name}
                                    </Link>
                                )}
                            </Show>
                        </>
                    )}
                </For>
            </nav>
        </Show>
    );
}
