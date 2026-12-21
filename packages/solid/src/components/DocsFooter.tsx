import { findNeighbour } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Card } from "@pureform/solid/card";
import { Text } from "@pureform/solid/text";
import type { JSX } from "@solidjs/web";
import { ArrowLeft, ArrowRight, SquarePen } from "lucide";
import { createMemo, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const FOOTER_SLOTS = {
    root: "pf-docs-footer",
    meta: "pf-docs-footer-meta",
    metaLink: "pf-docs-footer-meta-link",
    card: "pf-docs-footer-card",
    cardNext: "pf-docs-footer-card pf-docs-footer-card-next",
    label: "pf-docs-footer-label",
    title: "pf-docs-footer-title",
    titleNext: "pf-docs-footer-title pf-docs-footer-title-next",
} as const;

function formatLastModified(raw: string): string {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export interface DocsFooterProps {
    readonly url?: string | undefined;
    readonly editOnGithubUrl?: string | undefined;
    readonly lastModified?: string | undefined;
}

export function DocsFooter(props: DocsFooterProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    const neighbour = createMemo(() =>
        findNeighbour(ctx.tree(), props.url ?? pathname()),
    );

    const hasMeta = () => Boolean(props.editOnGithubUrl || props.lastModified);
    const hasNav = () => Boolean(neighbour().previous || neighbour().next);

    return (
        <Show when={hasMeta() || hasNav()}>
            <footer>
                <Show when={hasMeta()}>
                    <div class={slots().meta}>
                        <Show when={props.editOnGithubUrl}>
                            {(url) => (
                                <a
                                    href={url()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class={slots().metaLink}
                                >
                                    <LucideIcon icon={SquarePen} size={14} />
                                    Edit this page
                                </a>
                            )}
                        </Show>
                        <Show when={props.lastModified}>
                            {(modified) => (
                                <time datetime={modified()}>
                                    Last updated{" "}
                                    {formatLastModified(modified())}
                                </time>
                            )}
                        </Show>
                    </div>
                </Show>

                <Show when={hasNav()}>
                    <nav aria-label="Page pagination" class={slots().root}>
                        <Show when={neighbour().previous}>
                            {(prev) => (
                                <Link href={prev().url} class={slots().card}>
                                    <Card.Root variant="outlined" interactive>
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
                                    </Card.Root>
                                </Link>
                            )}
                        </Show>

                        <Show when={neighbour().next}>
                            {(next) => (
                                <Link
                                    href={next().url}
                                    class={slots().cardNext}
                                >
                                    <Card.Root variant="outlined" interactive>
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
                                            class={slots().titleNext}
                                        >
                                            {next().name}
                                            <LucideIcon
                                                icon={ArrowRight}
                                                size={16}
                                            />
                                        </Text>
                                    </Card.Root>
                                </Link>
                            )}
                        </Show>
                    </nav>
                </Show>
            </footer>
        </Show>
    );
}
