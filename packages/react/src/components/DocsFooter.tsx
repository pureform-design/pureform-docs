"use client";

import { findNeighbour } from "@pureform-docs/core";
import { useMemo, type ReactNode } from "react";

import { useDocsContext } from "../context.js";

export interface DocsFooterProps {
    readonly editOnGithubUrl?: string | undefined;
    readonly lastModified?: string | undefined;
}

/**
 * Previous / Next page pagination footer plus optional Edit-on-GitHub and last-modified links.
 */
export function DocsFooter(props: DocsFooterProps): ReactNode {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname()();
    const neighbours = useMemo(
        () => findNeighbour(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    return (
        <footer>
            {props.editOnGithubUrl || props.lastModified ? (
                <div className="pf-docs-breadcrumbs">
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
            <nav aria-label="Page pagination" className="pf-docs-footer">
                {neighbours.previous ? (
                    <Link
                        href={neighbours.previous.url}
                        className="pf-docs-footer-card"
                    >
                        <span className="pf-docs-footer-label">← Previous</span>
                        <span className="pf-docs-footer-title">
                            {neighbours.previous.name}
                        </span>
                    </Link>
                ) : null}
                {neighbours.next ? (
                    <Link
                        href={neighbours.next.url}
                        className="pf-docs-footer-card pf-docs-footer-card-next"
                    >
                        <span className="pf-docs-footer-label">Next →</span>
                        <span className="pf-docs-footer-title">
                            {neighbours.next.name}
                        </span>
                    </Link>
                ) : null}
            </nav>
        </footer>
    );
}
