"use client";

import { findNeighbour } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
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
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname()();
    const neighbours = useMemo(
        () => findNeighbour(ctx.tree, pathname),
        [ctx.tree, pathname],
    );
    const Link = ctx.adapter.Link;

    return (
        <footer
            style={{
                marginTop: "3rem",
                paddingTop: "1.5rem",
                borderTop: `1px solid ${tokens.outlineVariant}`,
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
            }}
        >
            {props.editOnGithubUrl || props.lastModified ? (
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.8125rem",
                        color: tokens.onSurfaceVariant,
                    }}
                >
                    {props.editOnGithubUrl ? (
                        <a
                            href={props.editOnGithubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "inherit" }}
                        >
                            Edit this page
                        </a>
                    ) : null}
                    {props.lastModified ? (
                        <span>Last updated: {props.lastModified}</span>
                    ) : null}
                </div>
            ) : null}
            <nav
                aria-label="Page pagination"
                style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "1rem",
                }}
            >
                <div>
                    {neighbours.previous ? (
                        <Link
                            href={neighbours.previous.url}
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                padding: "0.75rem 1rem",
                                border: `1px solid ${tokens.outlineVariant}`,
                                borderRadius: "0.5rem",
                                textDecoration: "none",
                                color: tokens.onSurface,
                            }}
                        >
                            <span
                                style={{
                                    fontSize: "0.75rem",
                                    color: tokens.onSurfaceVariant,
                                }}
                            >
                                ← Previous
                            </span>
                            <span style={{ fontWeight: 600 }}>
                                {neighbours.previous.name}
                            </span>
                        </Link>
                    ) : null}
                </div>
                <div>
                    {neighbours.next ? (
                        <Link
                            href={neighbours.next.url}
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-end",
                                padding: "0.75rem 1rem",
                                border: `1px solid ${tokens.outlineVariant}`,
                                borderRadius: "0.5rem",
                                textDecoration: "none",
                                color: tokens.onSurface,
                            }}
                        >
                            <span
                                style={{
                                    fontSize: "0.75rem",
                                    color: tokens.onSurfaceVariant,
                                }}
                            >
                                Next →
                            </span>
                            <span style={{ fontWeight: 600 }}>
                                {neighbours.next.name}
                            </span>
                        </Link>
                    ) : null}
                </div>
            </nav>
        </footer>
    );
}
