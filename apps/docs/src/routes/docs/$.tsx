import type { CommandAction, PageFeedbackPayload } from "@pureform-docs/core";
import { DocsLayout, DocsPage } from "@pureform-docs/solid";
import {
    createDocsHead,
    createDocsLoader,
    DocsNotFoundError,
} from "@pureform-docs/tanstack-start";
import type { JSX } from "@solidjs/web";
import { createFileRoute, notFound } from "@tanstack/solid-router";
import { createEffect, createSignal, Show } from "solid-js";

import { docsSource } from "../../docs";

interface MdxMod {
    readonly default: () => JSX.Element;
}

const docsLoader = createDocsLoader(docsSource, {
    onNotFound: () => {
        throw notFound();
    },
});

const SITE_URL =
    import.meta.env.VITE_SITE_URL ??
    "https://view-prod-8xwbvuad0t.launchpad.dpdns.org";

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
            baseUrl: SITE_URL,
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

function DocsCatchAllPage() {
    const data = Route.useLoaderData();
    const [Content, setContent] = createSignal<(() => JSX.Element) | undefined>(
        undefined,
    );

    let requestId = 0;

    createEffect(
        () => data()?.slugs,
        (slugs) => {
            const current = ++requestId;
            if (!slugs) {
                setContent(() => undefined);
                return;
            }
            const page = docsSource.getPage(slugs);
            if (!page) {
                setContent(() => undefined);
                return;
            }
            void (page.load() as Promise<MdxMod>).then((mod) => {
                if (current === requestId) {
                    setContent(() => mod.default);
                }
            });
        },
    );

    return (
        <DocsLayout title="Pureform Docs" commandActions={commandActions}>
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
                            siteUrl: SITE_URL,
                        }}
                    >
                        <Show
                            when={Content()}
                            keyed
                            fallback={<p>Loading document…</p>}
                        >
                            {(Comp) => <Comp />}
                        </Show>
                    </DocsPage>
                )}
            </Show>
        </DocsLayout>
    );
}
