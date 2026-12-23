import { css } from "$css";
import type { CommandAction, PageFeedbackPayload } from "@pureform-docs/core";
import { DocsLayout, DocsPage, DocsPageSkeleton } from "@pureform-docs/solid";
import {
    createDocsHead,
    createDocsLoader,
    DocsNotFoundError,
} from "@pureform-docs/tanstack-router";
import type { JSX } from "@solidjs/web";
import { createFileRoute, notFound } from "@tanstack/solid-router";
import { createMemo, lazy, Loading, Show } from "solid-js";

import { BrandMark } from "../../components/HomeShowcase";
import { docsSource, siteUrl } from "../../docs";

const docsBrandStyles = css({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
});

interface MdxMod {
    readonly default: () => JSX.Element;
}

const docsLoader = createDocsLoader(docsSource, {
    onNotFound: () => {
        throw notFound();
    },
});

export const Route = createFileRoute("/docs/$")({
    loader: ({ params }) => {
        try {
            return docsLoader({ params });
        } catch (error) {
            if (error instanceof DocsNotFoundError) {
                throw notFound();
            }
            throw error;
        }
    },
    head: ({ loaderData }) =>
        createDocsHead(loaderData?.page, {
            siteTitle: "Pureform Docs",
            ...(siteUrl ? { baseUrl: siteUrl } : {}),
        }),
    component: DocsCatchAllPage,
});

const commandActions: readonly CommandAction[] = [
    {
        id: "open-github",
        title: "Open GitHub repository",
        description: "View source code and issues on GitHub",
        keywords: ["github", "repo", "source", "issues"],
        onSelect: () => {
            window.open(
                "https://github.com/pureform-design/pureform-docs",
                "_blank",
                "noopener,noreferrer",
            );
        },
    },
    {
        id: "open-llms-txt",
        title: "Open llms.txt",
        description: "Machine-readable documentation index for LLMs",
        keywords: ["llms", "markdown", "ai", "txt"],
        onSelect: () => {
            window.open("/llms.txt", "_blank", "noopener,noreferrer");
        },
    },
    {
        id: "open-rss-feed",
        title: "Open RSS feed",
        description: "Subscribe to documentation updates",
        keywords: ["rss", "atom", "feed", "subscribe"],
        onSelect: () => {
            window.open("/rss.xml", "_blank", "noopener,noreferrer");
        },
    },
];

function handlePageFeedback(payload: PageFeedbackPayload) {
    if (typeof window !== "undefined") {
        window.dispatchEvent(
            new CustomEvent("pureform-docs:feedback", { detail: payload }),
        );
    }
}

const lazyPages = new Map<string, () => JSX.Element>();

function getLazyPage(
    slugs: readonly string[],
): (() => JSX.Element) | undefined {
    const key = slugs.join("/");
    const cached = lazyPages.get(key);
    if (cached) return cached;

    const page = docsSource.getPage(slugs);
    if (!page) return undefined;

    const Comp = lazy(() => page.load() as Promise<MdxMod>);
    lazyPages.set(key, Comp);
    return Comp;
}

function DocsCatchAllPage() {
    const data = Route.useLoaderData();
    const Content = createMemo(() => {
        const slugs = data()?.slugs;
        return slugs ? getLazyPage(slugs) : undefined;
    });

    return (
        <DocsLayout
            title={
                <span class={docsBrandStyles}>
                    <BrandMark size={24} />
                    <span>Pureform Docs</span>
                </span>
            }
            commandActions={commandActions}
        >
            <Show when={data()}>
                {(loaded) => (
                    <DocsPage
                        title={loaded().page.data.title}
                        description={loaded().page.data.description}
                        toc={loaded().page.toc}
                        full={loaded().page.data.full}
                        url={loaded().page.url}
                        readingTime={loaded().page.readingTime}
                        editOnGithubUrl={loaded().page.editUrl}
                        lastModified={loaded().page.lastModified}
                        onFeedback={handlePageFeedback}
                        llmActions={{
                            markdown: loaded().page.raw,
                        }}
                    >
                        <Loading fallback={<DocsPageSkeleton />}>
                            <Show when={Content()} keyed>
                                {(Comp) => <Comp />}
                            </Show>
                        </Loading>
                    </DocsPage>
                )}
            </Show>
        </DocsLayout>
    );
}
