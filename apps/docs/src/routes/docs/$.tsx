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
            siteTitle: "PureForm Docs",
        }),
    component: DocsCatchAllPage,
});

function DocsCatchAllPage() {
    const data = Route.useLoaderData();
    const [Content, setContent] = createSignal<(() => JSX.Element) | undefined>(
        undefined,
    );

    createEffect(
        () => data()?.slugs,
        (slugs) => {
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
                setContent(() => mod.default);
            });
        },
    );

    return (
        <DocsLayout title="PureForm Docs">
            <Show when={data()}>
                {(loaded) => (
                    <DocsPage
                        title={loaded().page.data.title}
                        description={loaded().page.data.description}
                        toc={loaded().page.toc}
                        full={loaded().page.data.full}
                    >
                        <Show
                            when={Content()}
                            fallback={<p>Loading document…</p>}
                        >
                            {(Comp) => Comp()()}
                        </Show>
                    </DocsPage>
                )}
            </Show>
        </DocsLayout>
    );
}
