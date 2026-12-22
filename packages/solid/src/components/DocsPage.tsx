import {
    formatReadingTime,
    type PageFeedbackPayload,
    type ReadingTime,
    type TocEntry,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Separator } from "@pureform/solid/separator";
import { Skeleton } from "@pureform/solid/skeleton";
import { Text } from "@pureform/solid/text";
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
    readonly children?: JSX.Element;
}

export function DocsPage(props: DocsPageProps): JSX.Element {
    const slots = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div class={slots().root}>
            <article class={slots().article}>
                <Breadcrumbs url={props.url} />
                <header class={slots().header}>
                    <Text
                        as="h1"
                        textStyle="headlineLarge"
                        class={slots().title}
                    >
                        {props.title}
                    </Text>
                    <Show when={props.description}>
                        <Text
                            as="p"
                            textStyle="bodyLarge"
                            class={slots().description}
                        >
                            {props.description}
                        </Text>
                    </Show>
                    <Show when={props.readingTime}>
                        {(rt) => (
                            <div class={slots().meta}>
                                <LucideIcon icon={Clock} size={14} />
                                <span>{formatReadingTime(rt())}</span>
                            </div>
                        )}
                    </Show>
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
                                    {...extra()}
                                />
                            );
                        }}
                    </Show>
                </header>
                <Separator />
                <div
                    class={slots().prose}
                    aria-busy={props.loading ? "true" : undefined}
                >
                    <Show when={props.loading} fallback={props.children}>
                        <div class={slots().skeleton}>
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
                    </Show>
                </div>
                <Show when={props.onFeedback}>
                    {(onFeedback) => (
                        <PageFeedback url={props.url} onSubmit={onFeedback()} />
                    )}
                </Show>
                <DocsFooter
                    url={props.url}
                    editOnGithubUrl={props.editOnGithubUrl}
                    lastModified={props.lastModified}
                />
            </article>

            <Show when={!props.full && props.toc && props.toc.length > 0}>
                <Toc items={props.toc ?? []} />
            </Show>
        </div>
    );
}
