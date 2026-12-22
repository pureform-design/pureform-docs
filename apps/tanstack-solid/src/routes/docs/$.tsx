import {
    createDocsHead,
    createDocsLoader,
    DocsLayout,
    DocsPage,
} from "@pureform-docs/tanstack-router-solid";
import type { JSX } from "@solidjs/web";
import { createFileRoute, notFound } from "@tanstack/solid-router";
import { createEffect, createSignal, Show } from "solid-js";
import { source } from "virtual:pureform-docs/source";

interface MdxMod {
    readonly default?: () => JSX.Element;
}

const loadDocs = createDocsLoader(source, {
    onNotFound: () => {
        throw notFound();
    },
});

export const Route = createFileRoute("/docs/$")({
    loader: ({ params }) => loadDocs({ params }),
    head: ({ loaderData }) =>
        createDocsHead(loaderData?.page, {
            siteTitle: "Pureform Docs",
        }),
    component: DocsCatchAllPage,
});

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
            const page = source.getPage(slugs);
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
        <DocsLayout title="Pureform Docs">
            <DocsPage
                title={data().page.data.title}
                description={data().page.data.description}
                toc={data().page.toc}
                loading={!Content()}
            >
                <Show when={Content()} keyed>
                    {(Comp) => <Comp />}
                </Show>
            </DocsPage>
        </DocsLayout>
    );
}
