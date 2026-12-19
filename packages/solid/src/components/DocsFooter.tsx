import { findNeighbour } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const FOOTER_SLOTS = {
    root: "pf-docs-footer",
    card: "pf-docs-footer-card",
    cardNext: "pf-docs-footer-card pf-docs-footer-card-next",
    label: "pf-docs-footer-label",
    title: "pf-docs-footer-title",
} as const;

export interface DocsFooterProps {
    readonly url?: string | undefined;
}

export function DocsFooter(props: DocsFooterProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const neighbour = createMemo(() =>
        findNeighbour(ctx.tree(), props.url ?? pathname()),
    );

    return (
        <Show when={neighbour().previous || neighbour().next}>
            <nav aria-label="Page pagination" class={slots().root}>
                <Show when={neighbour().previous}>
                    {(prev) => (
                        <Link href={prev().url} class={slots().card}>
                            <span class={slots().label}>Previous</span>
                            <span class={slots().title}>← {prev().name}</span>
                        </Link>
                    )}
                </Show>

                <Show when={neighbour().next}>
                    {(next) => (
                        <Link href={next().url} class={slots().cardNext}>
                            <span class={slots().label}>Next</span>
                            <span class={slots().title}>{next().name} →</span>
                        </Link>
                    )}
                </Show>
            </nav>
        </Show>
    );
}
