import { describe, expect, it } from "vitest";

import {
    buildAtomFeed,
    buildRssFeed,
    buildSitemapXml,
    createDocsSource,
    createFeedHandler,
    createSitemapHandler,
    resolveOgImagePath,
} from "./index.js";

const noopLoad = async () => ({ default: () => null });

describe("buildSitemapXml & createSitemapHandler", () => {
    it("emits valid sitemap XML with lastmod, changefreq, priority, and extraUrls", () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "index.mdx",
                    frontmatter: { title: "Home" },
                    lastModified: "2026-03-01T12:00:00Z",
                    load: noopLoad,
                },
                {
                    filePath: "guides/intro.mdx",
                    frontmatter: { title: "Intro" },
                    load: noopLoad,
                },
                {
                    filePath: "internal/secret.mdx",
                    frontmatter: { title: "Secret" },
                    load: noopLoad,
                },
            ],
        });

        const xml = buildSitemapXml(source, {
            siteUrl: "https://docs.example.com/",
            defaultChangeFreq: "weekly",
            defaultPriority: 0.7,
            exclude: ["/docs/internal"],
            extraUrls: [
                { url: "/", priority: 1.0, changeFreq: "daily" },
                { url: "https://docs.example.com/blog" },
            ],
        });

        expect(xml).toContain("<loc>https://docs.example.com/docs</loc>");
        expect(xml).toContain("<lastmod>2026-03-01T12:00:00.000Z</lastmod>");
        expect(xml).toContain("<changefreq>weekly</changefreq>");
        expect(xml).toContain("<priority>0.7</priority>");
        expect(xml).toContain(
            "<loc>https://docs.example.com/docs/guides/intro</loc>",
        );
        expect(xml).not.toContain("/docs/internal/secret");
        expect(xml).toContain("<loc>https://docs.example.com/</loc>");
        expect(xml).toContain("<priority>1.0</priority>");
        expect(xml).toContain("<loc>https://docs.example.com/blog</loc>");
    });

    it("emits xhtml:link hreflang alternates for multi-locale docs", () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            i18n: { languages: ["en", "ja"], defaultLanguage: "en" },
            pages: [
                {
                    filePath: "en/intro.mdx",
                    frontmatter: { title: "Intro" },
                    load: noopLoad,
                },
                {
                    filePath: "ja/intro.mdx",
                    frontmatter: { title: "はじめに" },
                    load: noopLoad,
                },
            ],
        });

        const xml = buildSitemapXml(source, {
            siteUrl: "https://docs.example.com",
        });

        expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
        expect(xml).toContain(
            '<xhtml:link rel="alternate" hreflang="en" href="https://docs.example.com/docs/intro" />',
        );
        expect(xml).toContain(
            '<xhtml:link rel="alternate" hreflang="ja" href="https://docs.example.com/ja/docs/intro" />',
        );
    });

    it("serves XML response via createSitemapHandler", async () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "index.mdx",
                    frontmatter: { title: "Home" },
                    load: noopLoad,
                },
            ],
        });
        const handler = createSitemapHandler(source, {
            siteUrl: "https://docs.example.com",
        });
        const res = handler(
            new Request("https://docs.example.com/sitemap.xml"),
        );
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toContain("application/xml");
        expect(await res.text()).toContain("<urlset");
    });
});

describe("buildRssFeed, buildAtomFeed & createFeedHandler", () => {
    const source = createDocsSource({
        baseUrl: "/docs",
        title: "Pureform & Friends",
        pages: [
            {
                filePath: "changelog/v1.mdx",
                frontmatter: {
                    title: "Release v1.0 <Beta>",
                    description: "First & best release",
                },
                lastModified: "2026-01-10T00:00:00Z",
                load: noopLoad,
            },
            {
                filePath: "changelog/v2.mdx",
                frontmatter: {
                    title: "Release v2.0",
                    description: "Second release",
                },
                lastModified: "2026-03-15T00:00:00Z",
                load: noopLoad,
            },
            {
                filePath: "guides/setup.mdx",
                frontmatter: { title: "Setup" },
                lastModified: "2026-02-01T00:00:00Z",
                load: noopLoad,
            },
        ],
    });

    it("sorts RSS items newest-first, supports include filters, and escapes XML", () => {
        const rss = buildRssFeed(source, {
            siteUrl: "https://docs.example.com",
            include: ["/docs/changelog"],
            language: "en-US",
        });

        expect(rss).toContain("<title>Pureform &amp; Friends</title>");
        expect(rss).toContain("<language>en-US</language>");
        expect(rss).toContain("Release v1.0 &lt;Beta&gt;");
        expect(rss).toContain("First &amp; best release");
        expect(rss).not.toContain("/docs/guides/setup");

        const idxV2 = rss.indexOf("Release v2.0");
        const idxV1 = rss.indexOf("Release v1.0");
        expect(idxV2).toBeGreaterThan(-1);
        expect(idxV1).toBeGreaterThan(idxV2);
    });

    it("builds valid Atom 1.0 feed with limit", () => {
        const atom = buildAtomFeed(source, {
            siteUrl: "https://docs.example.com",
            description: "Updates",
            limit: 1,
        });

        expect(atom).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
        expect(atom).toContain("<subtitle>Updates</subtitle>");
        expect(atom).toContain("Release v2.0");
        expect(atom).not.toContain("Release v1.0");
    });

    it("dispatches RSS vs Atom based on pathname in createFeedHandler", async () => {
        const handler = createFeedHandler(source, {
            siteUrl: "https://docs.example.com",
        });
        const rssRes = handler(new Request("https://docs.example.com/rss.xml"));
        expect(rssRes.headers.get("content-type")).toContain(
            "application/rss+xml",
        );
        expect(await rssRes.text()).toContain('<rss version="2.0"');

        const atomRes = handler(
            new Request("https://docs.example.com/atom.xml"),
        );
        expect(atomRes.headers.get("content-type")).toContain(
            "application/atom+xml",
        );
        expect(await atomRes.text()).toContain("<feed xmlns=");
    });
});

describe("resolveOgImagePath & ogImage frontmatter override", () => {
    it("resolves deterministic PNG paths for root and nested docs pages", () => {
        expect(resolveOgImagePath("/")).toBe("/og/index.png");
        expect(resolveOgImagePath("/docs/getting-started")).toBe(
            "/og/docs/getting-started.png",
        );
        expect(resolveOgImagePath("/docs/api/", "/social-cards/")).toBe(
            "/social-cards/docs/api.png",
        );
    });

    it("honors frontmatter ogImage string override and false opt-out", () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "default.mdx",
                    frontmatter: { title: "Default" },
                    ogImage: "/og/docs/default.png",
                    load: noopLoad,
                },
                {
                    filePath: "custom.mdx",
                    frontmatter: {
                        title: "Custom",
                        ogImage: "https://cdn.example.com/custom.png",
                    },
                    ogImage: "/og/docs/custom.png",
                    load: noopLoad,
                },
                {
                    filePath: "disabled.mdx",
                    frontmatter: { title: "Disabled", ogImage: false },
                    ogImage: "/og/docs/disabled.png",
                    load: noopLoad,
                },
            ],
        });

        expect(source.getPage(["default"])?.ogImage).toBe(
            "/og/docs/default.png",
        );
        expect(source.getPage(["custom"])?.ogImage).toBe(
            "https://cdn.example.com/custom.png",
        );
        expect(source.getPage(["disabled"])?.ogImage).toBeUndefined();
    });
});
