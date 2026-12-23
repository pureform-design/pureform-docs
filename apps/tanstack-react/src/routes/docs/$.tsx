import {
    createDocsHead,
    createDocsLoader,
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
} from "@pureform-docs/tanstack-router-react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { type ComponentType, type ReactNode, Suspense, use } from "react";
import { source } from "virtual:pureform-docs/source";

interface MdxMod {
    readonly default?: ComponentType;
}

const pagePromises = new Map<string, Promise<MdxMod>>();

function getPagePromise(slugs: readonly string[]): Promise<MdxMod> | undefined {
    const key = slugs.join("/");
    const cached = pagePromises.get(key);
    if (cached) return cached;

    const page = source.getPage(slugs);
    if (!page) return undefined;

    const promise = page.load() as Promise<MdxMod>;
    pagePromises.set(key, promise);
    return promise;
}

function DocsContent({
    promise,
}: {
    readonly promise: Promise<MdxMod>;
}): ReactNode {
    const mod = use(promise);
    const Content = mod.default;
    return Content ? <Content /> : null;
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

function DocsCatchAllPage(): ReactNode {
    const data = Route.useLoaderData();
    const promise = getPagePromise(data.slugs);

    return (
        <DocsLayout title="Pureform Docs">
            <DocsPage
                title={data.page.data.title}
                description={data.page.data.description}
                toc={data.page.toc}
            >
                {promise ? (
                    <Suspense fallback={<DocsPageSkeleton />}>
                        <DocsContent promise={promise} />
                    </Suspense>
                ) : null}
            </DocsPage>
        </DocsLayout>
    );
}
