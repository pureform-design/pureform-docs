import { findNeighbour } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface DocsFooterProps {
    readonly url?: string | undefined;
}

export function DocsFooter(props: DocsFooterProps): JSX.Element {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const neighbour = createMemo(() =>
        findNeighbour(ctx.tree(), props.url ?? pathname()),
    );

    return (
        <Show when={neighbour().previous || neighbour().next}>
            <nav aria-label="Page pagination" class="pf-docs-footer">
                <Show when={neighbour().previous}>
                    {(prev) => (
                        <Link href={prev().url} class="pf-docs-footer-card">
                            <span class="pf-docs-footer-label">Previous</span>
                            <span class="pf-docs-footer-title">
                                ← {prev().name}
                            </span>
                        </Link>
                    )}
                </Show>

                <Show when={neighbour().next}>
                    {(next) => (
                        <Link
                            href={next().url}
                            class="pf-docs-footer-card pf-docs-footer-card-next"
                        >
                            <span class="pf-docs-footer-label">Next</span>
                            <span class="pf-docs-footer-title">
                                {next().name} →
                            </span>
                        </Link>
                    )}
                </Show>
            </nav>
        </Show>
    );
}
