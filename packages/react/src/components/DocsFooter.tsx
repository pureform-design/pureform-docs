"use client";

import { findNeighbour } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Card } from "@pureform/react/card";
import { Text } from "@pureform/react/text";
import { ArrowLeft, ArrowRight, SquarePen } from "lucide";
import { useMemo, type ReactNode } from "react";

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
    readonly editOnGithubUrl?: string | undefined;
    readonly lastModified?: string | undefined;
}

/**
 * Previous / Next page pagination footer plus optional Edit-on-GitHub and last-modified links.
 */
export function DocsFooter(props: DocsFooterProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFooter", FOOTER_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const neighbours = useMemo(
        () => findNeighbour(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    return (
        <footer>
            {props.editOnGithubUrl || props.lastModified ? (
                <div className={slots.meta}>
                    {props.editOnGithubUrl ? (
                        <a
                            href={props.editOnGithubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={slots.metaLink}
                        >
                            <LucideIcon icon={SquarePen} size={14} />
                            Edit this page
                        </a>
                    ) : null}
                    {props.lastModified ? (
                        <time dateTime={props.lastModified}>
                            Last updated{" "}
                            {formatLastModified(props.lastModified)}
                        </time>
                    ) : null}
                </div>
            ) : null}
            <nav aria-label="Page pagination" className={slots.root}>
                {neighbours.previous ? (
                    <Link href={neighbours.previous.url} className={slots.card}>
                        <Card.Root variant="outlined" interactive>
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
                        </Card.Root>
                    </Link>
                ) : null}
                {neighbours.next ? (
                    <Link href={neighbours.next.url} className={slots.cardNext}>
                        <Card.Root variant="outlined" interactive>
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
                                className={slots.titleNext}
                            >
                                {neighbours.next.name}
                                <LucideIcon icon={ArrowRight} size={16} />
                            </Text>
                        </Card.Root>
                    </Link>
                ) : null}
            </nav>
        </footer>
    );
}
