"use client";

import { findNeighbour } from "@pureform-docs/core";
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
                        <span className={slots.label}>← Previous</span>
                        <span className={slots.title}>
                            {neighbours.previous.name}
                        </span>
                    </Link>
                ) : null}
                {neighbours.next ? (
                    <Link href={neighbours.next.url} className={slots.cardNext}>
                        <span className={slots.label}>Next →</span>
                        <span className={slots.title}>
                            {neighbours.next.name}
                        </span>
                    </Link>
                ) : null}
            </nav>
        </footer>
    );
}
