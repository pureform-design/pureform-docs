import { describe, expect, it } from "vitest";

import {
    buildLlmsFullTxt,
    buildLlmsTxt,
    createBuiltinSearchEngine,
    createDocsSource,
    createLlmsHandler,
    createMarkdownPageHandler,
    createServerSearchHandler,
    createStaticSearchClient,
    DocsSourceError,
    extractSearchDocument,
    findBreadcrumbs,
    findNeighbour,
    flattenTree,
    getSidebarTabs,
    isActiveUrl,
    type DocsRawMeta,
    type DocsRawPage,
} from "./index.js";

const noopLoad = async () => ({ default: () => null });

function createWorkedExampleSource() {
    const pages: DocsRawPage[] = [
        {
            filePath: "index.mdx",
            frontmatter: {
                title: "Introduction",
                description: "Welcome to pureform-docs",
            },
            toc: [
                { id: "overview", title: "Overview", depth: 2 },
                { id: "features", title: "Features", depth: 2 },
            ],
            markdown: "# Introduction\n\nWelcome to pureform-docs overview.",
            load: noopLoad,
        },
        {
            filePath: "guides/getting-started.mdx",
            frontmatter: {
                title: "Getting Started",
                description: "Install and configure pureform-docs",
            },
            toc: [{ id: "installation", title: "Installation", depth: 2 }],
            markdown: "# Getting Started\n\nInstall packages with bun.",
            load: noopLoad,
        },
        {
            filePath: "guides/routing.mdx",
            frontmatter: {
                title: "Routing",
                description: "Configure routing adapters",
            },
            toc: [{ id: "adapters", title: "Router Adapters", depth: 2 }],
            markdown:
                "# Routing\n\nConfigure Solid Start and TanStack Start routing adapters.",
            load: noopLoad,
        },
        {
            filePath: "guides/draft-notes.mdx",
            frontmatter: { title: "Draft Notes" },
            markdown: "# Draft Notes\n\nInternal draft.",
            load: noopLoad,
        },
    ];

    const metas: DocsRawMeta[] = [
        {
            filePath: "meta.json",
            data: {
                title: "Pureform Docs",
                pages: [
                    "index",
                    "---Guides---",
                    "guides",
                    "[GitHub](https://github.com/pureform-design/pureform-docs)",
                ],
            },
        },
        {
            filePath: "guides/meta.json",
            data: {
                title: "Guides",
                root: true,
                pages: ["getting-started", "...", "!draft-notes"],
            },
        },
    ];

    return createDocsSource({
        baseUrl: "/docs",
        pages,
        metas,
    });
}

describe("createDocsSource & page tree (worked example)", () => {
    it("builds ordered page tree with separator, root folder, exclusions, and external link", () => {
        const source = createWorkedExampleSource();
        const tree = source.getPageTree();

        expect(tree.name).toBe("Pureform Docs");
        expect(tree.children).toHaveLength(4);
        expect(tree.children[0]).toMatchObject({
            type: "page",
            name: "Introduction",
            url: "/docs",
        });
        expect(tree.children[1]).toEqual({
            type: "separator",
            name: "Guides",
        });
        expect(tree.children[2]).toMatchObject({
            type: "folder",
            name: "Guides",
            root: true,
        });
        const guidesFolder = tree.children[2];
        if (guidesFolder?.type !== "folder") {
            throw new Error("Expected guides folder");
        }
        expect(guidesFolder.children).toEqual([
            {
                type: "page",
                name: "Getting Started",
                url: "/docs/guides/getting-started",
                description: "Install and configure pureform-docs",
            },
            {
                type: "page",
                name: "Routing",
                url: "/docs/guides/routing",
                description: "Configure routing adapters",
            },
        ]);
        expect(tree.children[3]).toEqual({
            type: "page",
            name: "GitHub",
            url: "https://github.com/pureform-design/pureform-docs",
            external: true,
        });
    });

    it("computes breadcrumbs, neighbours, sidebar tabs, and active URL checks", () => {
        const source = createWorkedExampleSource();
        const tree = source.getPageTree();

        expect(findBreadcrumbs(tree, "/docs/guides/routing")).toEqual([
            { name: "Guides", url: undefined },
            { name: "Routing", url: "/docs/guides/routing" },
        ]);

        const neighbour = findNeighbour(tree, "/docs/guides/getting-started");
        expect(neighbour.previous?.url).toBe("/docs");
        expect(neighbour.next?.url).toBe("/docs/guides/routing");

        const tabs = getSidebarTabs(tree);
        expect(tabs).toHaveLength(1);
        expect(tabs[0]?.title).toBe("Guides");
        expect(tabs[0]?.url).toBe("/docs/guides/getting-started");
        expect(tabs[0]?.urls.has("/docs/guides/routing")).toBe(true);

        expect(flattenTree(tree).map((item) => item.url)).toEqual([
            "/docs",
            "/docs/guides/getting-started",
            "/docs/guides/routing",
        ]);

        expect(
            isActiveUrl("/docs/guides/routing", "/docs/guides/routing"),
        ).toBe(true);
        expect(isActiveUrl("/docs/guides/routing", "/docs/guides", true)).toBe(
            true,
        );
        expect(isActiveUrl("/docs/guides/routing", "/docs/guides", false)).toBe(
            false,
        );
    });

    it("resolves pages by slug and returns undefined for unknown slugs", () => {
        const source = createWorkedExampleSource();
        expect(source.getPage([])?.data.title).toBe("Introduction");
        expect(source.getPage(["guides", "routing"])?.url).toBe(
            "/docs/guides/routing",
        );
        expect(source.getPage(["does-not-exist"])).toBeUndefined();
    });

    it("builds llms.txt, llms-full.txt, and serves markdown endpoints excluding hidden pages", async () => {
        const source = createWorkedExampleSource();
        const llms = buildLlmsTxt(source, {
            siteUrl: "https://docs.pureform.dev",
            description: "Documentation framework",
        });

        expect(llms).toContain("# Pureform Docs");
        expect(llms).toContain(
            "- [Routing](https://docs.pureform.dev/docs/guides/routing.md): Configure routing adapters",
        );
        expect(llms).not.toContain("Draft Notes");

        const full = buildLlmsFullTxt(source);
        expect(full).toContain("# Routing");
        expect(full).toContain("Configure Solid Start and TanStack Start");

        const llmsHandler = createLlmsHandler(source);
        const llmsRes = llmsHandler(
            new Request("https://example.com/llms.txt"),
        );
        expect(llmsRes.status).toBe(200);
        expect(await llmsRes.text()).toContain("# Pureform Docs");

        const mdHandler = createMarkdownPageHandler(source);
        const mdRes = mdHandler(
            new Request("https://example.com/docs/guides/routing.md"),
        );
        expect(mdRes.status).toBe(200);
        expect(mdRes.headers.get("content-type")).toContain("text/markdown");
        expect(await mdRes.text()).toContain("routing adapters");

        const missingRes = mdHandler(
            new Request("https://example.com/docs/unknown.md"),
        );
        expect(missingRes.status).toBe(404);
    });
});

describe("i18n locale routing and fallback", () => {
    it("resolves locale-specific pages and falls back to default language", () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            i18n: {
                languages: ["en", "ja"],
                defaultLanguage: "en",
            },
            pages: [
                {
                    filePath: "en/index.mdx",
                    frontmatter: { title: "Intro EN" },
                    load: noopLoad,
                },
                {
                    filePath: "en/guide.mdx",
                    frontmatter: { title: "Guide EN" },
                    load: noopLoad,
                },
                {
                    filePath: "ja/index.mdx",
                    frontmatter: { title: "イントロ JA" },
                    load: noopLoad,
                },
            ],
        });

        expect(source.getLanguages()).toEqual(["en", "ja"]);
        expect(source.getPage([], "en")?.url).toBe("/docs");
        expect(source.getPage([], "ja")?.url).toBe("/ja/docs");
        expect(source.getPage([], "ja")?.data.title).toBe("イントロ JA");

        const jaFallback = source.getPage(["guide"], "ja");
        expect(jaFallback?.data.title).toBe("Guide EN");
        expect(jaFallback?.url).toBe("/ja/docs/guide");
        expect(jaFallback?.locale).toBe("ja");
    });
});

describe("builtin search engine and handlers", () => {
    it("indexes, ranks, filters, serializes, and serves search queries", async () => {
        const source = createWorkedExampleSource();
        const docs = source
            .getPages()
            .filter((p) => !p.filePath.includes("draft-notes"))
            .map((p) =>
                extractSearchDocument(p, {
                    tag: p.slugs[0] === "guides" ? "guides" : "general",
                }),
            );

        const engine = createBuiltinSearchEngine();
        await engine.index(docs);

        const hits = await engine.search({ query: "routing" });
        expect(hits.length).toBeGreaterThan(0);
        expect(hits[0]?.url).toBe("/docs/guides/routing");

        expect(await engine.search({ query: "   " })).toEqual([]);
        expect(await engine.search({ query: "zzzznotfound" })).toEqual([]);

        const filtered = await engine.search({
            query: "pureform",
            tag: "general",
        });
        expect(filtered.every((h) => h.url === "/docs")).toBe(true);

        // Serialization round-trip + static client
        const serialized = engine.serialize();
        const restored = createBuiltinSearchEngine();
        const staticClient = createStaticSearchClient(
            () => serialized,
            restored,
        );
        const staticHits = await staticClient.search({ query: "routing" });
        expect(staticHits[0]?.url).toBe("/docs/guides/routing");

        // Server Request -> Response handler
        const handler = createServerSearchHandler(restored);
        const res = await handler(
            new Request("https://example.com/api/search?query=routing&limit=5"),
        );
        expect(res.status).toBe(200);
        const json = (await res.json()) as { url: string }[];
        expect(json[0]?.url).toBe("/docs/guides/routing");
    });
});

describe("edge cases & validation errors", () => {
    it("throws actionable DocsSourceError on malformed meta.json", () => {
        expect(() =>
            createDocsSource({
                pages: [],
                metas: [
                    { filePath: "guides/meta.json", data: "{ invalid json" },
                ],
            }),
        ).toThrowError(DocsSourceError);

        expect(() =>
            createDocsSource({
                pages: [],
                metas: [
                    {
                        filePath: "guides/meta.json",
                        data: { unknownField: true },
                    },
                ],
            }),
        ).toThrow(/guides\/meta\.json/);
    });

    it("throws DUPLICATE_SLUG error on colliding file paths", () => {
        expect(() =>
            createDocsSource({
                pages: [
                    {
                        filePath: "foo.mdx",
                        frontmatter: { title: "Foo" },
                        load: noopLoad,
                    },
                    {
                        filePath: "foo/index.mdx",
                        frontmatter: { title: "Foo Index" },
                        load: noopLoad,
                    },
                ],
            }),
        ).toThrowError(/Duplicate docs slug/);
    });

    it("falls back to humanized filename when frontmatter title is missing", () => {
        const source = createDocsSource({
            pages: [
                {
                    filePath: "quick-start.mdx",
                    load: noopLoad,
                },
            ],
        });
        expect(source.getPage(["quick-start"])?.data.title).toBe("Quick Start");
    });
});
