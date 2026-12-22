import {
    createDocsHead,
    createDocsLoader,
    DocsLayout,
    DocsPage,
} from "@pureform-docs/tanstack-router-react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { type ComponentType, type ReactNode, useEffect, useState } from "react";
import { source } from "virtual:pureform-docs/source";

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
    const [Content, setContent] = useState<ComponentType | null>(null);

    useEffect(() => {
        let active = true;
        const page = source.getPage(data.slugs);
        if (!page) return;
        void page.load().then((mod: unknown) => {
            if (!active) return;
            const resolved = mod as { default?: ComponentType };
            setContent(() => resolved.default ?? null);
        });
        return () => {
            active = false;
        };
    }, [data.slugs]);

    return (
        <DocsLayout title="Pureform Docs">
            <DocsPage
                title={data.page.data.title}
                description={data.page.data.description}
                toc={data.page.toc}
                loading={!Content}
            >
                {Content ? <Content /> : null}
            </DocsPage>
        </DocsLayout>
    );
}
