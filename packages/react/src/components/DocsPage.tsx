"use client";

import {
    formatReadingTime,
    type PageFeedbackPayload,
    type ReadingTime,
    type TocEntry,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Separator } from "@pureform/react/separator";
import { Skeleton } from "@pureform/react/skeleton";
import { Text } from "@pureform/react/text";
import { Clock } from "lucide";
import type { ReactNode } from "react";

import { useDocsSlots } from "../styling.js";
import { Breadcrumbs } from "./Breadcrumbs.js";
import { DocsFooter } from "./DocsFooter.js";
import { PageFeedback } from "./PageFeedback.js";
import { PageLlmActions, type PageLlmActionsProps } from "./PageLlmActions.js";
import { Toc } from "./Toc.js";

const PAGE_SLOTS = {
    root: "pf-docs-page",
    article: "pf-docs-article",
    header: "pf-docs-page-header",
    title: "pf-docs-page-title",
    description: "pf-docs-page-description",
    meta: "pf-docs-page-meta",
    prose: "pf-docs-prose",
    skeleton: "pf-docs-page-skeleton",
} as const;

export interface DocsPageProps {
    readonly title: string;
    readonly description?: string | undefined;
    readonly toc?: readonly TocEntry[] | undefined;
    readonly full?: boolean | undefined;
    readonly readingTime?: ReadingTime | undefined;
    readonly editOnGithubUrl?: string | undefined;
    readonly lastModified?: string | undefined;
    readonly url?: string | undefined;
    readonly onFeedback?:
        | ((payload: PageFeedbackPayload) => void | Promise<void>)
        | undefined;
    readonly llmActions?: boolean | PageLlmActionsProps | undefined;
    /** Show a skeleton placeholder in the document body while page content is loading. */
    readonly loading?: boolean | undefined;
    readonly children?: ReactNode;
}

/**
 * Documentation article frame: breadcrumbs, title/description header, MDX body,
 * pagination footer, and optional right-rail Table of Contents.
 */
export function DocsPage(props: DocsPageProps): ReactNode {
    const slots = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div className={slots.root}>
            <article className={slots.article}>
                <Breadcrumbs />
                <header className={slots.header}>
                    <Text
                        as="h1"
                        textStyle="headlineLarge"
                        className={slots.title}
                    >
                        {props.title}
                    </Text>
                    {props.description ? (
                        <Text
                            as="p"
                            textStyle="bodyLarge"
                            className={slots.description}
                        >
                            {props.description}
                        </Text>
                    ) : null}
                    {props.readingTime ? (
                        <div className={slots.meta}>
                            <LucideIcon icon={Clock} size={14} />
                            <span>{formatReadingTime(props.readingTime)}</span>
                        </div>
                    ) : null}
                    {props.llmActions ? (
                        <PageLlmActions
                            pageUrl={props.url}
                            title={props.title}
                            {...(typeof props.llmActions === "object"
                                ? props.llmActions
                                : {})}
                        />
                    ) : null}
                </header>
                <Separator />
                <div
                    className={slots.prose}
                    aria-busy={props.loading ? "true" : undefined}
                >
                    {props.loading ? (
                        <div className={slots.skeleton}>
                            <Skeleton
                                shape="text"
                                animation="shimmer"
                                label="Loading document"
                                tokens={{ width: "45%", textHeight: "1.5rem" }}
                            />
                            <Skeleton
                                shape="text"
                                animation="shimmer"
                                tokens={{ width: "100%" }}
                            />
                            <Skeleton
                                shape="text"
                                animation="shimmer"
                                tokens={{ width: "92%" }}
                            />
                            <Skeleton
                                shape="text"
                                animation="shimmer"
                                tokens={{ width: "78%" }}
                            />
                            <Skeleton
                                shape="rectangle"
                                animation="shimmer"
                                tokens={{ width: "100%", height: "7rem" }}
                            />
                            <Skeleton
                                shape="text"
                                animation="shimmer"
                                tokens={{ width: "100%" }}
                            />
                            <Skeleton
                                shape="text"
                                animation="shimmer"
                                tokens={{ width: "68%" }}
                            />
                        </div>
                    ) : (
                        props.children
                    )}
                </div>
                {props.onFeedback ? (
                    <PageFeedback url={props.url} onSubmit={props.onFeedback} />
                ) : null}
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
