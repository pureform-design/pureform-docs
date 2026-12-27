import {
    formatReadingTime,
    type PageFeedbackPayload,
    type ReadingTime,
    type ResolvedEditSource,
    type TocEntry,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Separator } from "@pureform/solid-web/separator";
import { Skeleton } from "@pureform/solid-web/skeleton";
import { Text } from "@pureform/solid-web/text";
import type { JSX } from "@solidjs/web";
import { Clock } from "lucide";
import { Show } from "solid-js";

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
    readonly llmActionsNode: JSX.Element;
}

export interface DocsPageProseSlotProps extends DocsPageSlotData {
    readonly children?: JSX.Element;
}

export interface DocsPageHeaderProps extends PartialPageSlotData {
    readonly llmActionsNode?: JSX.Element;
}

export interface DocsPageProseProps extends PartialPageSlotData {
    readonly children?: JSX.Element;
}

export interface DocsPageSlots {
    readonly breadcrumbs?:
        | ((props: DocsPageSlotData) => JSX.Element)
        | undefined;
    readonly header?:
        | ((props: DocsPageHeaderSlotProps) => JSX.Element)
        | undefined;
    readonly llmActions?:
        | ((props: DocsPageSlotData) => JSX.Element)
        | undefined;
    readonly separator?: ((props: DocsPageSlotData) => JSX.Element) | undefined;
    readonly prose?:
        | ((props: DocsPageProseSlotProps) => JSX.Element)
        | undefined;
    readonly feedback?: ((props: DocsPageSlotData) => JSX.Element) | undefined;
    readonly footer?: ((props: DocsPageSlotData) => JSX.Element) | undefined;
    readonly toc?: ((props: DocsPageSlotData) => JSX.Element) | undefined;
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
    readonly children?: JSX.Element;
}

function extendPageSlotData<T extends object>(
    base: DocsPageSlotData,
    extra: T,
): DocsPageSlotData & T {
    return Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(base),
            ...Object.getOwnPropertyDescriptors(extra),
        },
    ) as DocsPageSlotData & T;
}

/**
 * Shimmer skeleton placeholder for the document body while MDX content loads.
 * Use as a `<Loading fallback={<DocsPageSkeleton />}>` boundary inside `<DocsPage>`.
 */
export function DocsPageSkeleton(): JSX.Element {
    const slots = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div class={slots().skeleton} aria-busy="true">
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

export function DocsPageHeader(props: DocsPageHeaderProps): JSX.Element {
    const classes = useDocsSlots("docsPage", PAGE_SLOTS);
    const resolved = () => props.classes ?? classes();
    const readingTimeText = () =>
        props.formattedReadingTime ??
        (props.readingTime ? formatReadingTime(props.readingTime) : undefined);

    return (
        <header class={resolved().header}>
            <Text as="h1" textStyle="headlineLarge" class={resolved().title}>
                {props.title}
            </Text>
            <Show when={props.description}>
                <Text
                    as="p"
                    textStyle="bodyLarge"
                    class={resolved().description}
                >
                    {props.description}
                </Text>
            </Show>
            <Show when={readingTimeText()}>
                {(text) => (
                    <div class={resolved().meta}>
                        <LucideIcon icon={Clock} size={14} />
                        <span>{text()}</span>
                    </div>
                )}
            </Show>
            {props.llmActionsNode !== undefined ? (
                props.llmActionsNode
            ) : (
                <Show when={props.llmActions}>
                    {(actions) => {
                        const extra = () => {
                            const value = actions();
                            return typeof value === "object" ? value : {};
                        };
                        return (
                            <PageLlmActions
                                pageUrl={props.url}
                                title={props.title}
                                editSource={props.editSource ?? props.editUrl}
                                {...extra()}
                            />
                        );
                    }}
                </Show>
            )}
        </header>
    );
}

export function DocsPageProse(props: DocsPageProseProps): JSX.Element {
    const classes = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div class={(props.classes ?? classes()).prose}>{props.children}</div>
    );
}

export function DocsPage(props: DocsPageProps): JSX.Element {
    const classes = useDocsSlots("docsPage", PAGE_SLOTS);

    const resolvedEditSource = (): ResolvedEditSource | undefined => {
        const raw = props.editSource;
        const base = typeof raw === "string" ? { url: raw } : raw;
        const url = props.editUrl ?? base?.url;
        if (!url) return undefined;
        return { ...base, url };
    };

    const slotData: DocsPageSlotData = {
        get title() {
            return props.title;
        },
        get description() {
            return props.description;
        },
        get toc() {
            return props.toc ?? [];
        },
        get full() {
            return Boolean(props.full);
        },
        get readingTime() {
            return props.readingTime;
        },
        get formattedReadingTime() {
            return props.readingTime
                ? formatReadingTime(props.readingTime)
                : undefined;
        },
        get editUrl() {
            return resolvedEditSource()?.url;
        },
        get editSource() {
            return resolvedEditSource();
        },
        get lastModified() {
            return props.lastModified;
        },
        get url() {
            return props.url;
        },
        get onFeedback() {
            return props.onFeedback;
        },
        get llmActions() {
            return props.llmActions;
        },
        get classes() {
            return classes();
        },
    };

    const renderLlmActions = (): JSX.Element =>
        props.slots?.llmActions ? (
            props.slots.llmActions(slotData)
        ) : (
            <Show when={props.llmActions}>
                {(actions) => {
                    const extra = () => {
                        const value = actions();
                        return typeof value === "object" ? value : {};
                    };
                    return (
                        <PageLlmActions
                            pageUrl={props.url}
                            title={props.title}
                            editSource={resolvedEditSource()}
                            {...extra()}
                        />
                    );
                }}
            </Show>
        );

    const headerProps = extendPageSlotData(slotData, {
        get llmActionsNode() {
            return renderLlmActions();
        },
    });

    const proseProps = extendPageSlotData(slotData, {
        get children() {
            return props.children;
        },
    });

    return (
        <div class={classes().root}>
            <article class={classes().article}>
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
                        url={props.url}
                        llmActions={props.llmActions}
                        llmActionsNode={renderLlmActions()}
                        classes={classes()}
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
                    <DocsPageProse classes={classes()}>
                        {props.children}
                    </DocsPageProse>
                )}

                {props.slots?.feedback ? (
                    props.slots.feedback(slotData)
                ) : (
                    <Show when={props.onFeedback}>
                        {(onFeedback) => (
                            <PageFeedback
                                url={props.url}
                                onSubmit={onFeedback()}
                            />
                        )}
                    </Show>
                )}

                {props.slots?.footer ? (
                    props.slots.footer(slotData)
                ) : (
                    <DocsFooter
                        url={props.url}
                        editSource={resolvedEditSource()}
                        lastModified={props.lastModified}
                    />
                )}
            </article>

            {props.slots?.toc ? (
                props.slots.toc(slotData)
            ) : (
                <Show when={!props.full && props.toc && props.toc.length > 0}>
                    <Toc items={props.toc ?? []} />
                </Show>
            )}
        </div>
    );
}
