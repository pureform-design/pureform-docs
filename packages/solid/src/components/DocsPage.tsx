import type { TocEntry } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

import { useDocsSlots } from "../styling.js";
import { Breadcrumbs } from "./Breadcrumbs.js";
import { DocsFooter } from "./DocsFooter.js";
import { Toc } from "./Toc.js";

const PAGE_SLOTS = {
    root: "pf-docs-page",
    article: "pf-docs-article",
    header: "pf-docs-page-header",
    title: "pf-docs-page-title",
    description: "pf-docs-page-description",
    prose: "pf-docs-prose",
} as const;

export interface DocsPageProps {
    readonly title: string;
    readonly description?: string | undefined;
    readonly toc?: readonly TocEntry[] | undefined;
    readonly full?: boolean | undefined;
    readonly url?: string | undefined;
    readonly children?: JSX.Element;
}

export function DocsPage(props: DocsPageProps): JSX.Element {
    const slots = useDocsSlots("docsPage", PAGE_SLOTS);

    return (
        <div class={slots().root}>
            <article class={slots().article}>
                <Breadcrumbs url={props.url} />
                <header class={slots().header}>
                    <h1 class={slots().title}>{props.title}</h1>
                    <Show when={props.description}>
                        <p class={slots().description}>{props.description}</p>
                    </Show>
                </header>
                <div class={slots().prose}>{props.children}</div>
                <DocsFooter url={props.url} />
            </article>

            <Show when={!props.full && props.toc && props.toc.length > 0}>
                <Toc items={props.toc ?? []} />
            </Show>
        </div>
    );
}
