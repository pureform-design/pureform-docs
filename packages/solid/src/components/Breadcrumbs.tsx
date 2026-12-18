import { findBreadcrumbs } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface BreadcrumbsProps {
    readonly url?: string | undefined;
}

export function Breadcrumbs(props: BreadcrumbsProps): JSX.Element {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const items = createMemo(() =>
        findBreadcrumbs(ctx.tree(), props.url ?? pathname()),
    );

    return (
        <Show when={items().length > 0}>
            <nav aria-label="Breadcrumb" class="pf-docs-breadcrumbs">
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
                                <Link href={item.url!}>{item.name}</Link>
                            </Show>
                        </>
                    )}
                </For>
            </nav>
        </Show>
    );
}
