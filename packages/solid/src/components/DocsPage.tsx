import type { TocEntry } from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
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
    const tokens = useMdxTokens();

    return (
        <div
            style={{
                display: "flex",
                gap: "2rem",
                "max-width": "72rem",
                margin: "0 auto",
                padding: "2rem 1.5rem",
            }}
        >
            <article style={{ flex: 1, "min-width": 0 }}>
                <Breadcrumbs url={props.url} />
                <header style={{ "margin-bottom": "1.5rem" }}>
                    <h1
                        style={{
                            margin: 0,
                            "font-size": "2rem",
                            "line-height": 1.2,
                            color: tokens().onSurface,
                        }}
                    >
                        {props.title}
                    </h1>
                    <Show when={props.description}>
                        <p
                            style={{
                                "margin-top": "0.5rem",
                                "font-size": "1.0625rem",
                                color: tokens().onSurfaceVariant,
                            }}
                        >
                            {props.description}
                        </p>
                    </Show>
                </header>
                <div>{props.children}</div>
                <DocsFooter url={props.url} />
            </article>

            <Show when={!props.full && props.toc && props.toc.length > 0}>
                <Toc items={props.toc ?? []} />
            </Show>
        </div>
    );
}
