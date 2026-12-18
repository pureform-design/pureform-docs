import { findNeighbour } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface DocsFooterProps {
    readonly url?: string | undefined;
}

export function DocsFooter(props: DocsFooterProps): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const neighbour = createMemo(() =>
        findNeighbour(ctx.tree(), props.url ?? pathname()),
    );

    return (
        <Show when={neighbour().previous || neighbour().next}>
            <nav
                aria-label="Page pagination"
                style={{
                    display: "grid",
                    "grid-template-columns": "1fr 1fr",
                    gap: "1rem",
                    "margin-top": "2.5rem",
                    "padding-top": "1.5rem",
                    "border-top": `1px solid ${tokens().outlineVariant}`,
                }}
            >
                <div>
                    <Show when={neighbour().previous}>
                        {(prev) => (
                            <Link href={prev().url}>
                                <div
                                    style={{
                                        padding: "0.75rem 1rem",
                                        "border-radius": "0.5rem",
                                        border: `1px solid ${tokens().outlineVariant}`,
                                        "background-color":
                                            tokens().surfaceContainerLow,
                                    }}
                                >
                                    <div
                                        style={{
                                            "font-size": "0.75rem",
                                            color: tokens().onSurfaceVariant,
                                        }}
                                    >
                                        Previous
                                    </div>
                                    <div
                                        style={{
                                            "font-weight": "600",
                                            color: tokens().onSurface,
                                        }}
                                    >
                                        ← {prev().name}
                                    </div>
                                </div>
                            </Link>
                        )}
                    </Show>
                </div>

                <div style={{ "text-align": "right" }}>
                    <Show when={neighbour().next}>
                        {(next) => (
                            <Link href={next().url}>
                                <div
                                    style={{
                                        padding: "0.75rem 1rem",
                                        "border-radius": "0.5rem",
                                        border: `1px solid ${tokens().outlineVariant}`,
                                        "background-color":
                                            tokens().surfaceContainerLow,
                                    }}
                                >
                                    <div
                                        style={{
                                            "font-size": "0.75rem",
                                            color: tokens().onSurfaceVariant,
                                        }}
                                    >
                                        Next
                                    </div>
                                    <div
                                        style={{
                                            "font-weight": "600",
                                            color: tokens().onSurface,
                                        }}
                                    >
                                        {next().name} →
                                    </div>
                                </div>
                            </Link>
                        )}
                    </Show>
                </div>
            </nav>
        </Show>
    );
}
