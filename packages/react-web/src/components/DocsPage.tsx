"use client";

import {
    formatReadingTime,
    type PageFeedbackPayload,
    type ReadingTime,
    type ResolvedEditSource,
    type TocEntry,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Separator } from "@pureform/react-web/separator";
import { Skeleton } from "@pureform/react-web/skeleton";
import { Text } from "@pureform/react-web/text";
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

export interface DocsPageClassNames {
    readonly root: string;
    readonly article: string;
    readonly header: string;
    readonly title: string;
    readonly description: string;
    readonly meta: string;
    readonly prose: string;
    readonly skeleton: string;
}

export interface DocsPageSlotData {
    readonly title: string;
    readonly description: string | undefined;
    readonly toc: readonly TocEntry[];
    readonly full: boolean;
    readonly readingTime: ReadingTime | undefined;
    readonly formattedReadingTime: string | undefined;
    readonly editUrl: string | undefined;
    readonly editSource: ResolvedEditSource | undefined;
    readonly lastModified: string | undefined;
    readonly url: string | undefined;
    readonly onFeedback:
        | ((payload: PageFeedbackPayload) => void | Promise<void>)
        | undefined;
    readonly llmActions: boolean | PageLlmActionsProps | undefined;
    readonly classes: DocsPageClassNames;
}

type PartialPageSlotData = {
    readonly [K in keyof DocsPageSlotData]?: DocsPageSlotData[K] | undefined;
};

export interface DocsPageHeaderSlotProps extends DocsPageSlotData {
    readonly llmActionsNode: ReactNode;
}

export interface DocsPageProseSlotProps extends DocsPageSlotData {
    readonly children?: ReactNode;
}

export interface DocsPageHeaderProps extends PartialPageSlotData {
    readonly llmActionsNode?: ReactNode;
}

export interface DocsPageProseProps extends PartialPageSlotData {
    readonly children?: ReactNode;
}

export interface DocsPageSlots {
    readonly breadcrumbs?: ((props: DocsPageSlotData) => ReactNode) | undefined;
    readonly header?:
        | ((props: DocsPageHeaderSlotProps) => ReactNode)
        | undefined;
    readonly llmActions?: ((props: DocsPageSlotData) => ReactNode) | undefined;
    readonly separator?: ((props: DocsPageSlotData) => ReactNode) | undefined;
    readonly prose?: ((props: DocsPageProseSlotProps) => ReactNode) | undefined;
    readonly feedback?: ((props: DocsPageSlotData) => ReactNode) | undefined;
    readonly footer?: ((props: DocsPageSlotData) => ReactNode) | undefined;
    readonly toc?: ((props: DocsPageSlotData) => ReactNode) | undefined;
}

export interface DocsPageProps {
    readonly title: string;
    readonly description?: string | undefined;
    readonly toc?: readonly TocEntry[] | undefined;
    readonly full?: boolean | undefined;
    readonly readingTime?: ReadingTime | undefined;
    readonly editUrl?: string | undefined;
    readonly editSource?: string | ResolvedEditSource | undefined;
    readonly lastModified?: string | undefined;
    readonly url?: string | undefined;
    readonly onFeedback?:
        | ((payload: PageFeedbackPayload) => void | Promise<void>)
        | undefined;
    readonly llmActions?: boolean | PageLlmActionsProps | undefined;
    readonly slots?: DocsPageSlots | undefined;
    readonly children?: ReactNode;
}

/**
 * Shimmer skeleton placeholder for the document body while MDX content loads.
 * Use inside `<Suspense fallback={<DocsPageSkeleton />}>` or as a conditional fallback inside `<DocsPage>`.
 */
export function DocsPageSkeleton(): ReactNode {
    const slots = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div className={slots.skeleton} aria-busy="true">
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
    );
}

export function DocsPageHeader(props: DocsPageHeaderProps): ReactNode {
    const classes = useDocsSlots("docsPage", PAGE_SLOTS);
    const resolved = props.classes ?? classes;
    const readingTimeText =
        props.formattedReadingTime ??
        (props.readingTime ? formatReadingTime(props.readingTime) : undefined);

    return (
        <header className={resolved.header}>
            <Text as="h1" textStyle="headlineLarge" className={resolved.title}>
                {props.title}
            </Text>
            {props.description ? (
                <Text
                    as="p"
                    textStyle="bodyLarge"
                    className={resolved.description}
                >
                    {props.description}
                </Text>
            ) : null}
            {readingTimeText ? (
                <div className={resolved.meta}>
                    <LucideIcon icon={Clock} size={14} />
                    <span>{readingTimeText}</span>
                </div>
            ) : null}
            {props.llmActionsNode !== undefined ? (
                props.llmActionsNode
            ) : props.llmActions ? (
                <PageLlmActions
                    pageUrl={props.url}
                    title={props.title}
                    editSource={props.editSource ?? props.editUrl}
                    {...(typeof props.llmActions === "object"
                        ? props.llmActions
                        : {})}
                />
            ) : null}
        </header>
    );
}

export function DocsPageProse(props: DocsPageProseProps): ReactNode {
    const classes = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div className={(props.classes ?? classes).prose}>{props.children}</div>
    );
}

/**
 * Documentation article frame: breadcrumbs, title/description header, MDX body,
 * pagination footer, and optional right-rail Table of Contents.
 */
export function DocsPage(props: DocsPageProps): ReactNode {
    const classes = useDocsSlots("docsPage", PAGE_SLOTS);
    const formattedReadingTime = props.readingTime
        ? formatReadingTime(props.readingTime)
        : undefined;

    const resolvedEditSource: ResolvedEditSource | undefined = (() => {
        const raw = props.editSource;
        const base = typeof raw === "string" ? { url: raw } : raw;
        const url = props.editUrl ?? base?.url;
        if (!url) return undefined;
        return { ...base, url };
    })();

    const slotData: DocsPageSlotData = {
        title: props.title,
        description: props.description,
        toc: props.toc ?? [],
        full: Boolean(props.full),
        readingTime: props.readingTime,
        formattedReadingTime,
        editUrl: resolvedEditSource?.url,
        editSource: resolvedEditSource,
        lastModified: props.lastModified,
        url: props.url,
        onFeedback: props.onFeedback,
        llmActions: props.llmActions,
        classes,
    };

    const llmActionsNode = props.slots?.llmActions ? (
        props.slots.llmActions(slotData)
    ) : props.llmActions ? (
        <PageLlmActions
            pageUrl={props.url}
            title={props.title}
            editSource={resolvedEditSource}
            {...(typeof props.llmActions === "object" ? props.llmActions : {})}
        />
    ) : null;

    const headerProps: DocsPageHeaderSlotProps = {
        ...slotData,
        llmActionsNode,
    };

    const proseProps: DocsPageProseSlotProps = {
        ...slotData,
        children: props.children,
    };

    return (
        <div className={classes.root}>
            <article className={classes.article}>
                {props.slots?.breadcrumbs ? (
                    props.slots.breadcrumbs(slotData)
                ) : (
                    <Breadcrumbs url={props.url} />
                )}

                {props.slots?.header ? (
                    props.slots.header(headerProps)
                ) : (
                    <DocsPageHeader
                        title={props.title}
                        description={props.description}
                        readingTime={props.readingTime}
                        formattedReadingTime={formattedReadingTime}
                        url={props.url}
                        llmActions={props.llmActions}
                        llmActionsNode={llmActionsNode}
                        classes={classes}
                    />
                )}

                {props.slots?.separator ? (
                    props.slots.separator(slotData)
                ) : (
                    <Separator />
                )}

                {props.slots?.prose ? (
                    props.slots.prose(proseProps)
                ) : (
                    <DocsPageProse classes={classes}>
                        {props.children}
                    </DocsPageProse>
                )}

                {props.slots?.feedback ? (
                    props.slots.feedback(slotData)
                ) : props.onFeedback ? (
                    <PageFeedback url={props.url} onSubmit={props.onFeedback} />
                ) : null}

                {props.slots?.footer ? (
                    props.slots.footer(slotData)
                ) : (
                    <DocsFooter
                        url={props.url}
                        editSource={resolvedEditSource}
                        lastModified={props.lastModified}
                    />
                )}
            </article>

            {props.slots?.toc ? (
                props.slots.toc(slotData)
            ) : !props.full && props.toc && props.toc.length > 0 ? (
                <Toc items={props.toc} />
            ) : null}
        </div>
    );
}
