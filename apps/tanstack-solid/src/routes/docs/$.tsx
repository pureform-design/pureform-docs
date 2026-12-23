import {
    createDocsHead,
    createDocsLoader,
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
} from "@pureform-docs/tanstack-router-solid";
import type { JSX } from "@solidjs/web";
import { createFileRoute, notFound } from "@tanstack/solid-router";
import { createMemo, lazy, Loading, Show } from "solid-js";
import { source } from "virtual:pureform-docs/source";

interface MdxMod {
    readonly default: () => JSX.Element;
}

const lazyPages = new Map<string, () => JSX.Element>();

function getLazyPage(
    slugs: readonly string[],
): (() => JSX.Element) | undefined {
    const key = slugs.join("/");
    const cached = lazyPages.get(key);
    if (cached) return cached;

    const page = source.getPage(slugs);
    if (!page) return undefined;

    const Comp = lazy(() => page.load() as Promise<MdxMod>);
    lazyPages.set(key, Comp);
    return Comp;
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
    const Content = createMemo(() => {
        const slugs = data()?.slugs;
        return slugs ? getLazyPage(slugs) : undefined;
    });

    return (
        <DocsLayout title="Pureform Docs">
            <DocsPage
                title={data().page.data.title}
                description={data().page.data.description}
                toc={data().page.toc}
            >
                <Loading fallback={<DocsPageSkeleton />}>
                    <Show when={Content()} keyed>
                        {(Comp) => <Comp />}
                    </Show>
                </Loading>
            </DocsPage>
        </DocsLayout>
    );
}
