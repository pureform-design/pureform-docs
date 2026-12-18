import type { TocEntry } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

import { Breadcrumbs } from "./Breadcrumbs.js";
import { DocsFooter } from "./DocsFooter.js";
import { Toc } from "./Toc.js";

export interface DocsPageProps {
    readonly title: string;
    readonly description?: string | undefined;
    readonly toc?: readonly TocEntry[] | undefined;
    readonly full?: boolean | undefined;
    readonly url?: string | undefined;
    readonly children?: JSX.Element;
}

export function DocsPage(props: DocsPageProps): JSX.Element {
    return (
        <div class="pf-docs-page">
            <article class="pf-docs-article">
                <Breadcrumbs url={props.url} />
                <header class="pf-docs-page-header">
                    <h1 class="pf-docs-page-title">{props.title}</h1>
                    <Show when={props.description}>
                        <p class="pf-docs-page-description">
                            {props.description}
                        </p>
                    </Show>
                </header>
                <div class="pf-docs-prose">{props.children}</div>
                <DocsFooter url={props.url} />
            </article>

            <Show when={!props.full && props.toc && props.toc.length > 0}>
                <Toc items={props.toc ?? []} />
            </Show>
        </div>
    );
}
