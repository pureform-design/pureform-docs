import {
    createBuiltinSearchEngine,
    createDocsSource,
    createStaticSearchClient,
    extractSearchDocument,
} from "@pureform-docs/core";
import { PureformProvider } from "@pureform/solid";
import { createWebRegistry } from "@pureform/styling-web";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";

afterEach(cleanup);

import {
    createMemoryAdapter,
    DocsLayout,
    DocsPage,
    DocsProvider,
} from "./index.js";

const noopLoad = async () => ({ default: () => null });

function makeFixture() {
    const source = createDocsSource({
        baseUrl: "/docs",
        pages: [
            {
                filePath: "index.mdx",
                frontmatter: {
                    title: "Introduction",
                    description: "Welcome to pureform-docs",
                },
                toc: [{ id: "overview", title: "Overview", depth: 2 }],
                markdown: "# Introduction\n\nWelcome.",
                load: noopLoad,
            },
            {
                filePath: "guides/routing.mdx",
                frontmatter: {
                    title: "Routing",
                    description: "Configure routing adapters",
                },
                toc: [{ id: "adapters", title: "Router Adapters", depth: 2 }],
                markdown: "# Routing\n\nSolid Start and TanStack Start.",
                load: noopLoad,
            },
        ],
        metas: [
            {
                filePath: "meta.json",
                data: {
                    title: "Pureform Docs",
                    pages: ["index", "---Guides---", "guides"],
                },
            },
            {
                filePath: "guides/meta.json",
                data: {
                    title: "Guides",
                    pages: ["routing"],
                },
            },
        ],
    });

    const engine = createBuiltinSearchEngine();
    void engine.index(source.getPages().map((p) => extractSearchDocument(p)));
    const searchClient = createStaticSearchClient(
        () => engine.serialize(),
        createBuiltinSearchEngine(),
    );

    return { source, searchClient };
}

describe("@pureform-docs/solid", () => {
    it("renders DocsLayout, Sidebar, Breadcrumbs, DocsPage, Toc, and DocsFooter", () => {
        const { source, searchClient } = makeFixture();
        const adapter = createMemoryAdapter("/docs/guides/routing");
        const page = source.getPage(["guides", "routing"])!;

        render(() => (
            <DocsProvider
                adapter={adapter}
                tree={source.getPageTree()}
                searchClient={searchClient}
            >
                <DocsLayout title="Pureform Docs">
                    <DocsPage
                        title={page.data.title}
                        description={page.data.description}
                        toc={page.toc}
                    >
                        <p>Page body content</p>
                    </DocsPage>
                </DocsLayout>
            </DocsProvider>
        ));

        expect(screen.getByText("Pureform Docs")).toBeTruthy();
        expect(screen.getByText("Page body content")).toBeTruthy();
        expect(screen.getByText("On this page")).toBeTruthy();
        expect(screen.getByText("Router Adapters")).toBeTruthy();
        expect(screen.getByText("Previous")).toBeTruthy();
    });

    it("opens SearchDialog, queries SearchClient, and navigates on selection", async () => {
        const { source, searchClient } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <DocsProvider
                adapter={adapter}
                tree={source.getPageTree()}
                searchClient={searchClient}
            >
                <DocsLayout title="Pureform Docs">
                    <DocsPage title="Introduction">
                        <p>Intro</p>
                    </DocsPage>
                </DocsLayout>
            </DocsProvider>
        ));

        fireEvent.click(screen.getByText("Search ⌘K"));
        const input = await screen.findByPlaceholderText("Search docs…");
        fireEvent.input(input, { target: { value: "routing" } });

        await waitFor(() => {
            expect(screen.getByRole("option")).toBeTruthy();
        });

        fireEvent.click(screen.getByRole("option").querySelector("button")!);
        await waitFor(() => {
            expect(adapter.usePathname()()).toBe("/docs/guides/routing");
        });
    });

    it("applies custom component classes from PureformProvider registry", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const registry = createWebRegistry({
            docsLayout: () => ({
                root: { class: "pf-custom-layout" },
                header: { class: "pf-custom-header" },
                headerBrand: { class: "" },
                headerTitle: { class: "" },
                headerActions: { class: "" },
                searchTrigger: { class: "" },
                body: { class: "" },
                main: { class: "" },
            }),
            docsControl: () => ({
                root: { class: "pf-custom-control" },
            }),
        });

        const { container } = render(() => (
            <PureformProvider registry={registry}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(container.querySelector(".pf-custom-layout")).toBeTruthy();
        expect(container.querySelector(".pf-custom-header")).toBeTruthy();
        expect(container.querySelector(".pf-custom-control")).toBeTruthy();
        expect(container.innerHTML).not.toContain("[object Object]");
    });
});
