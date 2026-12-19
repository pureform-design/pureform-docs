import { findNeighbour } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Card } from "@pureform/solid/card";
import { Text } from "@pureform/solid/text";
import type { JSX } from "@solidjs/web";
import { ArrowLeft, ArrowRight } from "lucide";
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
                            <Card.Root variant="outlined">
                                <Card.Content>
                                    <Text
                                        as="span"
                                        textStyle="labelSmall"
                                        class={slots().label}
                                    >
                                        Previous
                                    </Text>
                                    <Text
                                        as="span"
                                        textStyle="titleSmall"
                                        class={slots().title}
                                    >
                                        <LucideIcon
                                            icon={ArrowLeft}
                                            size={16}
                                        />
                                        {prev().name}
                                    </Text>
                                </Card.Content>
                            </Card.Root>
                        </Link>
                    )}
                </Show>

                <Show when={neighbour().next}>
                    {(next) => (
                        <Link href={next().url} class={slots().cardNext}>
                            <Card.Root variant="outlined">
                                <Card.Content>
                                    <Text
                                        as="span"
                                        textStyle="labelSmall"
                                        class={slots().label}
                                    >
                                        Next
                                    </Text>
                                    <Text
                                        as="span"
                                        textStyle="titleSmall"
                                        class={slots().title}
                                    >
                                        {next().name}
                                        <LucideIcon
                                            icon={ArrowRight}
                                            size={16}
                                        />
                                    </Text>
                                </Card.Content>
                            </Card.Root>
                        </Link>
                    )}
                </Show>
            </nav>
        </Show>
    );
}
