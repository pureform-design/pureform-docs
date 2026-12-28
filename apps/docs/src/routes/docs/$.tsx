import {
    createDocsPageCache,
    findNeighbour,
    type CommandAction,
    type PageFeedbackPayload,
} from "@pureform-docs/core";
import {
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
} from "@pureform-docs/solid-web";
import {
    createDocsHead,
    createDocsLoader,
    DocsNotFoundError,
} from "@pureform-docs/tanstack-router";
import { dynamic, type JSX } from "@solidjs/web";
import { createFileRoute, notFound } from "@tanstack/solid-router";
import { createEffect, Loading, Show } from "solid-js";

import { SiteAppBar, SiteBrand } from "../../components/SiteAppBar";
import { docsSource, docsTree, siteUrl } from "../../docs";

interface MdxMod {
    readonly default: () => JSX.Element;
}

const pageCache = createDocsPageCache<MdxMod>(docsSource);

const docsLoader = createDocsLoader(docsSource, {
    cache: pageCache,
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

function scheduleIdle(task: () => void): () => void {
    if (typeof window === "undefined") {
        return () => {};
    }
    if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(task);
        return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(task, 150);
    return () => clearTimeout(timer);
}

function DocsCatchAllPage() {
    const data = Route.useLoaderData();
    const Content = dynamic(() => {
        const slugs = data()?.slugs;
        if (!slugs) return undefined;
        const resolved = pageCache.get(slugs);
        if (resolved) return resolved.default;
        return pageCache.preload(slugs).then((mod) => {
            if (!mod) {
                throw new DocsNotFoundError(slugs);
            }
            return mod.default;
        });
    });

    createEffect(
        () => data()?.page.url,
        (url) => {
            if (!url || typeof window === "undefined") return;
            return scheduleIdle(() => {
                const { previous, next } = findNeighbour(docsTree, url);
                if (previous)
                    void pageCache.preloadUrl(previous.url).catch(() => {});
                if (next) void pageCache.preloadUrl(next.url).catch(() => {});
            });
        },
    );

    return (
        <DocsLayout
            title={<SiteBrand />}
            slots={{
                header: (headerProps) => (
                    <SiteAppBar docsHeader={headerProps} />
                ),
            }}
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
                        editSource={loaded().page.editSource}
                        lastModified={loaded().page.lastModified}
                        onFeedback={handlePageFeedback}
                        llmActions={{
                            markdown: loaded().page.raw,
                        }}
                    >
                        <Loading
                            fallback={<DocsPageSkeleton />}
                            on={loaded().page.url}
                        >
                            <Content />
                        </Loading>
                    </DocsPage>
                )}
            </Show>
        </DocsLayout>
    );
}
