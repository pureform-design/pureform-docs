import { findBreadcrumbs } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface BreadcrumbsProps {
    readonly url?: string | undefined;
}

export function Breadcrumbs(props: BreadcrumbsProps): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const items = createMemo(() =>
        findBreadcrumbs(ctx.tree(), props.url ?? pathname()),
    );

    return (
        <Show when={items().length > 0}>
            <nav
                aria-label="Breadcrumb"
                style={{
                    display: "flex",
                    "align-items": "center",
                    gap: "0.375rem",
                    "font-size": "0.8125rem",
                    color: tokens().onSurfaceVariant,
                    "margin-bottom": "0.75rem",
                }}
            >
                <For each={items()}>
                    {(item, idx) => (
                        <>
                            <Show when={idx() > 0}>
                                <span aria-hidden="true">/</span>
                            </Show>
                            <Show
                                when={item.url && idx() < items().length - 1}
                                fallback={
                                    <span
                                        style={{
                                            color:
                                                idx() === items().length - 1
                                                    ? tokens().onSurface
                                                    : "inherit",
                                            "font-weight":
                                                idx() === items().length - 1
                                                    ? "500"
                                                    : "400",
                                        }}
                                    >
                                        {item.name}
                                    </span>
                                }
                            >
                                <Link href={item.url!}>{item.name}</Link>
                            </Show>
                        </>
                    )}
                </For>
            </nav>
        </Show>
    );
}
