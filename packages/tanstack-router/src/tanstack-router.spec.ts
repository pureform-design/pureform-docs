import { createDocsPageCache, createDocsSource } from "@pureform-docs/core";
import { describe, expect, it, vi } from "vitest";

import {
    createDocsHead,
    createDocsLoader,
    DocsNotFoundError,
    parseSplatSlug,
    resolveTanStackLinkPreload,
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

describe("@pureform-docs/tanstack-router", () => {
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

    it("maps DocsLinkPrefetch values to TanStack Router preload modes", () => {
        expect(resolveTanStackLinkPreload(undefined)).toBeUndefined();
        expect(resolveTanStackLinkPreload(undefined, "viewport")).toBe(
            "viewport",
        );
        expect(resolveTanStackLinkPreload(false, "intent")).toBe(false);
        expect(resolveTanStackLinkPreload(true)).toBe("intent");
        expect(resolveTanStackLinkPreload("intent")).toBe("intent");
        expect(resolveTanStackLinkPreload("viewport")).toBe("viewport");
        expect(resolveTanStackLinkPreload("render")).toBe("render");
    });

    it("warms the provided DocsPageCache on loader runs unless preload is false", async () => {
        const mod = { default: () => null };
        const load = vi.fn<() => Promise<unknown>>(async () => mod);
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "guides/start.mdx",
                    frontmatter: { title: "Quick Start" },
                    toc: [],
                    markdown: "# Quick Start",
                    load,
                },
            ],
        });
        const cache = createDocsPageCache(source);

        const disabledLoader = createDocsLoader(source, {
            cache,
            preload: false,
        });
        disabledLoader({ params: { _splat: "guides/start" } });
        expect(load).not.toHaveBeenCalled();

        const warmingLoader = createDocsLoader(source, {
            cache,
            preload: true,
        });
        warmingLoader({ params: { _splat: "guides/start" } });
        expect(load).toHaveBeenCalledTimes(1);

        await Promise.resolve();
        expect(cache.get(["guides", "start"])).toBe(mod);
    });
});
