"use client";

import type { TocEntry } from "@pureform-docs/core";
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
    return (
        <div className="pf-docs-page">
            <article className="pf-docs-article">
                <Breadcrumbs />
                <header className="pf-docs-page-header">
                    <h1 className="pf-docs-page-title">{props.title}</h1>
                    {props.description ? (
                        <p className="pf-docs-page-description">
                            {props.description}
                        </p>
                    ) : null}
                </header>
                <div className="pf-docs-prose">{props.children}</div>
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
