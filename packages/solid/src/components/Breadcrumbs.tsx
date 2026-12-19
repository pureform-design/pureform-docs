import { findBreadcrumbs } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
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
        <Show when={items().length > 0}>
            <nav aria-label="Breadcrumb" class={slots().root}>
                <For each={items()}>
                    {(item, idx) => (
                        <>
                            <Show when={idx() > 0}>
                                <span
                                    aria-hidden="true"
                                    class={slots().separator}
                                >
                                    /
                                </span>
                            </Show>
                            <Show
                                when={item.url && idx() < items().length - 1}
                                fallback={
                                    <span
                                        class={slots().current}
                                        data-current={
                                            idx() === items().length - 1
                                                ? "true"
                                                : undefined
                                        }
                                    >
                                        {item.name}
                                    </span>
                                }
                            >
                                <Link href={item.url!} class={slots().link}>
                                    {item.name}
                                </Link>
                            </Show>
                        </>
                    )}
                </For>
            </nav>
        </Show>
    );
}
