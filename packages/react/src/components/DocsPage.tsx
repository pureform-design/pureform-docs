"use client";

import type { TocEntry } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
import type { ReactNode } from "react";

import { Breadcrumbs } from "./Breadcrumbs.js";
import { DocsFooter } from "./DocsFooter.js";
import { Toc } from "./Toc.js";

export interface DocsPageProps {
    readonly title: string;
    readonly description?: string;
    readonly toc?: readonly TocEntry[];
    readonly full?: boolean;
    readonly editOnGithubUrl?: string;
    readonly lastModified?: string;
    readonly children?: ReactNode;
}

/**
 * Documentation article frame: breadcrumbs, title/description header, MDX body,
 * pagination footer, and optional right-rail Table of Contents.
 */
export function DocsPage(props: DocsPageProps): ReactNode {
    const tokens = useMdxTokens();

    return (
        <div
            style={{
                display: "flex",
                alignItems: "flex-start",
                width: "100%",
            }}
        >
            <article
                style={{
                    flex: 1,
                    minWidth: 0,
                    maxWidth: props.full ? "none" : "48rem",
                    margin: "0 auto",
                    padding: "2rem 2.5rem",
                }}
            >
                <Breadcrumbs />
                <header style={{ marginBottom: "1.5rem" }}>
                    <h1
                        style={{
                            margin: 0,
                            fontSize: "2rem",
                            fontWeight: 700,
                            color: tokens.onSurface,
                        }}
                    >
                        {props.title}
                    </h1>
                    {props.description ? (
                        <p
                            style={{
                                marginTop: "0.5rem",
                                fontSize: "1.0625rem",
                                color: tokens.onSurfaceVariant,
                            }}
                        >
                            {props.description}
                        </p>
                    ) : null}
                </header>
                <div>{props.children}</div>
                <DocsFooter
                    editOnGithubUrl={props.editOnGithubUrl}
                    lastModified={props.lastModified}
                />
            </article>
            {!props.full && props.toc && props.toc.length > 0 ? (
                <Toc items={props.toc} />
            ) : null}
        </div>
    );
}
