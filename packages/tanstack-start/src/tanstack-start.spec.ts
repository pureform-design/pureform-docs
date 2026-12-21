import { createDocsSource, type SearchEngine } from "@pureform-docs/core";
import { describe, expect, it } from "vitest";

import {
    createDocsApiHandlers,
    createDocsHead,
    createDocsLlmsRouteHandlers,
    createDocsLoader,
    createDocsMarkdownRouteHandlers,
    createDocsMiddleware,
    createDocsSearchRouteHandlers,
    DocsNotFoundError,
    parseSplatSlug,
} from "./index";

function createTestSource() {
    return createDocsSource({
        baseUrl: "/docs",
        pages: [
            {
                filePath: "index.mdx",
                frontmatter: {
                    title: "Introduction",
                    description: "Welcome to Pureform Docs",
                },
                toc: [],
                markdown: "# Introduction\n\nWelcome.",
                load: async () => ({ default: () => null }),
            },
            {
                filePath: "guides/start.mdx",
                frontmatter: {
                    title: "Quick Start",
                    description: "Get up and running",
                },
                toc: [],
                markdown: "# Quick Start\n\nInstall packages.",
                load: async () => ({ default: () => null }),
            },
        ],
    });
}

describe("@pureform-docs/tanstack-start", () => {
    it("parses splat params into normalized slug segments", () => {
        expect(parseSplatSlug(undefined)).toEqual([]);
        expect(parseSplatSlug("")).toEqual([]);
        expect(parseSplatSlug("/guides/start/")).toEqual(["guides", "start"]);
        expect(parseSplatSlug("guides//start")).toEqual(["guides", "start"]);
    });

    it("loads matching pages with neighbours and breadcrumbs", () => {
        const source = createTestSource();
        const loader = createDocsLoader(source);

        const indexResult = loader({ params: { _splat: "" } });
        expect(indexResult.page.data.title).toBe("Introduction");
        expect(indexResult.url).toBe("/docs");
        expect(indexResult.neighbours.next?.url).toBe("/docs/guides/start");

        const guideResult = loader({ params: { _splat: "guides/start" } });
        expect(guideResult.page.data.title).toBe("Quick Start");
        expect(guideResult.slugs).toEqual(["guides", "start"]);
        expect(guideResult.neighbours.previous?.url).toBe("/docs");
        expect(guideResult.breadcrumbs.length).toBeGreaterThan(0);

        expect(() => loader({ params: { _splat: "missing" } })).toThrow(
            DocsNotFoundError,
        );
    });

    it("builds TanStack Router head meta tags", () => {
        const source = createTestSource();
        const page = source.getPage(["guides", "start"]);
        const head = createDocsHead(page, {
            siteTitle: "Pureform Docs",
            baseUrl: "https://docs.pureform.dev/",
            ogImage: "/og/docs/guides/start.png",
        });

        expect(head.meta).toEqual([
            { title: "Quick Start | Pureform Docs" },
            { property: "og:title", content: "Quick Start | Pureform Docs" },
            { property: "og:type", content: "article" },
            { name: "twitter:card", content: "summary_large_image" },
            { name: "twitter:title", content: "Quick Start | Pureform Docs" },
            { name: "description", content: "Get up and running" },
            { property: "og:description", content: "Get up and running" },
            { name: "twitter:description", content: "Get up and running" },
            {
                property: "og:url",
                content: "https://docs.pureform.dev/docs/guides/start",
            },
            {
                property: "og:image",
                content: "https://docs.pureform.dev/og/docs/guides/start.png",
            },
            {
                name: "twitter:image",
                content: "https://docs.pureform.dev/og/docs/guides/start.png",
            },
        ]);
    });

    it("creates TanStack Start server route handlers for search, llms, and markdown", async () => {
        const source = createTestSource();
        const searchEngine: SearchEngine = {
            name: "mock",
            index: async () => {},
            serialize: async () => "",
            deserialize: async () => {},
            search: async (query) => [
                {
                    id: "1",
                    url: "/docs/guides/start",
                    title: "Quick Start",
                    content: `Matched ${query.query}`,
                    type: "page",
                    score: 1,
                },
            ],
        };

        const searchHandlers = createDocsSearchRouteHandlers(searchEngine);
        const searchRes = await searchHandlers.GET({
            request: new Request("http://localhost/api/search?query=start"),
        });
        expect(searchRes.status).toBe(200);
        const hits = (await searchRes.json()) as Array<{ title: string }>;
        expect(hits[0]?.title).toBe("Quick Start");

        const llmsHandlers = createDocsLlmsRouteHandlers(source, {
            title: "Pureform Docs",
        });
        const llmsRes = await llmsHandlers.GET({
            request: new Request("http://localhost/llms.txt"),
        });
        expect(llmsRes.status).toBe(200);
        expect(await llmsRes.text()).toContain("# Pureform Docs");

        const mdHandlers = createDocsMarkdownRouteHandlers(source);
        const mdRes = await mdHandlers.GET({
            request: new Request("http://localhost/docs/guides/start.md"),
        });
        expect(mdRes.status).toBe(200);
        expect(await mdRes.text()).toContain("# Quick Start");

        const combined = createDocsApiHandlers({ source, searchEngine });
        expect(combined.search).toBeDefined();
        expect(combined.llms).toBeDefined();
        expect(combined.markdown).toBeDefined();
    });

    it("serves search, llms.txt, llms-full.txt, and .md via createDocsMiddleware and falls through otherwise", async () => {
        const source = createTestSource();
        const searchEngine: SearchEngine = {
            name: "mock",
            index: async () => {},
            serialize: async () => "",
            deserialize: async () => {},
            search: async (query) => [
                {
                    id: "1",
                    url: "/docs/guides/start",
                    title: "Quick Start",
                    content: `Matched ${query.query}`,
                    type: "page",
                    score: 1,
                },
            ],
        };

        const middleware = createDocsMiddleware({
            source,
            searchEngine,
            llmsOptions: { title: "Pureform Docs" },
        });
        const next = () => ({ passedThrough: true as const });

        const searchRes = await middleware({
            request: new Request("http://localhost/api/search?query=start"),
            next,
        });
        expect(searchRes).toBeInstanceOf(Response);
        expect((searchRes as Response).status).toBe(200);

        const llmsRes = await middleware({
            request: new Request("http://localhost/llms.txt"),
            next,
        });
        expect(llmsRes).toBeInstanceOf(Response);
        expect(await (llmsRes as Response).text()).toContain("# Pureform Docs");

        const mdRes = await middleware({
            request: new Request("http://localhost/docs/guides/start.md"),
            next,
        });
        expect(mdRes).toBeInstanceOf(Response);
        expect(await (mdRes as Response).text()).toContain("# Quick Start");

        const missingMdRes = await middleware({
            request: new Request("http://localhost/docs/missing.md"),
            next,
        });
        expect(missingMdRes).toEqual({ passedThrough: true });

        const postRes = await middleware({
            request: new Request("http://localhost/api/search", {
                method: "POST",
            }),
            next,
        });
        expect(postRes).toEqual({ passedThrough: true });

        const otherRes = await middleware({
            request: new Request("http://localhost/docs/guides/start"),
            next,
        });
        expect(otherRes).toEqual({ passedThrough: true });
    });

    it("routes POST requests to optional aiHandler and mcpHandler in createDocsMiddleware", async () => {
        const source = createTestSource();
        const middleware = createDocsMiddleware({
            source,
            aiHandler: () => new Response("ai-ok", { status: 200 }),
            mcpHandler: () => new Response("mcp-ok", { status: 200 }),
        });
        const next = () => ({ passedThrough: true as const });

        const aiRes = await middleware({
            request: new Request("http://localhost/api/ai", {
                method: "POST",
                body: "{}",
            }),
            next,
        });
        expect(aiRes).toBeInstanceOf(Response);
        expect(await (aiRes as Response).text()).toBe("ai-ok");

        const mcpRes = await middleware({
            request: new Request("http://localhost/api/mcp", {
                method: "POST",
                body: "{}",
            }),
            next,
        });
        expect(mcpRes).toBeInstanceOf(Response);
        expect(await (mcpRes as Response).text()).toBe("mcp-ok");
    });
});
