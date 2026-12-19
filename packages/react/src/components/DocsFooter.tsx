"use client";

import { findNeighbour } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Card } from "@pureform/react/card";
import { Text } from "@pureform/react/text";
import { ArrowLeft, ArrowRight } from "lucide";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const FOOTER_SLOTS = {
    root: "pf-docs-footer",
    card: "pf-docs-footer-card",
    cardNext: "pf-docs-footer-card pf-docs-footer-card-next",
    label: "pf-docs-footer-label",
    title: "pf-docs-footer-title",
} as const;

const META_SLOTS = {
    root: "pf-docs-breadcrumbs",
} as const;

export interface DocsFooterProps {
    readonly editOnGithubUrl?: string | undefined;
    readonly lastModified?: string | undefined;
}

/**
 * Previous / Next page pagination footer plus optional Edit-on-GitHub and last-modified links.
 */
export function DocsFooter(props: DocsFooterProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const meta = useDocsSlots("docsBreadcrumbs", META_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const neighbours = useMemo(
        () => findNeighbour(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    return (
        <footer>
            {props.editOnGithubUrl || props.lastModified ? (
                <div className={meta.root}>
                    {props.editOnGithubUrl ? (
                        <a
                            href={props.editOnGithubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Edit this page
                        </a>
                    ) : null}
                    {props.lastModified ? (
                        <span>Last updated: {props.lastModified}</span>
                    ) : null}
                </div>
            ) : null}
            <nav aria-label="Page pagination" className={slots.root}>
                {neighbours.previous ? (
                    <Link href={neighbours.previous.url} className={slots.card}>
                        <Card.Root variant="outlined">
                            <Card.Content>
                                <Text
                                    as="span"
                                    textStyle="labelSmall"
                                    className={slots.label}
                                >
                                    Previous
                                </Text>
                                <Text
                                    as="span"
                                    textStyle="titleSmall"
                                    className={slots.title}
                                >
                                    <LucideIcon icon={ArrowLeft} size={16} />
                                    {neighbours.previous.name}
                                </Text>
                            </Card.Content>
                        </Card.Root>
                    </Link>
                ) : null}
                {neighbours.next ? (
                    <Link href={neighbours.next.url} className={slots.cardNext}>
                        <Card.Root variant="outlined">
                            <Card.Content>
                                <Text
                                    as="span"
                                    textStyle="labelSmall"
                                    className={slots.label}
                                >
                                    Next
                                </Text>
                                <Text
                                    as="span"
                                    textStyle="titleSmall"
                                    className={slots.title}
                                >
                                    {neighbours.next.name}
                                    <LucideIcon icon={ArrowRight} size={16} />
                                </Text>
                            </Card.Content>
                        </Card.Root>
                    </Link>
                ) : null}
            </nav>
        </footer>
    );
}
