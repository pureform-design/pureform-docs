import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Plugin, ResolvedConfig } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pureformDocs, renderOgImagePng } from "./index.js";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const tempDirs: string[] = [];

function createTempDocsDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "pureform-docs-pub-"));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) rmSync(dir, { recursive: true, force: true });
    }
});

describe("renderOgImagePng", () => {
    it("renders a valid PNG buffer via Satori + ResVG", async () => {
        const png = await renderOgImagePng(
            {
                title: "Getting Started",
                description: "Build framework-agnostic documentation sites.",
                section: "guides",
                url: "https://docs.example.com/docs/guides/getting-started",
            },
            {
                siteName: "Pureform Docs",
                accentColor: "#6366f1",
            },
        );

        expect(png).toBeInstanceOf(Uint8Array);
        expect(png.byteLength).toBeGreaterThan(1000);
        expect(Array.from(png.slice(0, 8))).toEqual(PNG_MAGIC);
    });
});

describe("pureformDocs generateBundle publishing assets", () => {
    it("emits sitemap.xml, rss.xml, atom.xml, and PNG OG images", async () => {
        const dir = createTempDocsDir();
        writeFileSync(
            join(dir, "index.mdx"),
            `---\ntitle: Home\ndescription: Welcome to the docs\n---\n\n# Home\n`,
            "utf8",
        );
        writeFileSync(
            join(dir, "no-og.mdx"),
            `---\ntitle: No OG\nogImage: false\n---\n\n# No OG\n`,
            "utf8",
        );

        const plugins = pureformDocs({
            dir,
            baseUrl: "/docs",
            siteUrl: "https://docs.example.com",
            title: "Test Docs",
            sitemap: true,
            feed: true,
            og: true,
            mdx: false,
            lastUpdated: false,
        });
        const plugin = plugins[0] as Plugin;

        const configResolved =
            typeof plugin.configResolved === "function"
                ? plugin.configResolved
                : plugin.configResolved?.handler;
        await configResolved?.call(
            {} as never,
            { root: dir } as ResolvedConfig,
        );

        const emitted: { fileName: string; source: string | Uint8Array }[] = [];
        const emitFile = vi.fn<
            (asset: { fileName: string; source: string | Uint8Array }) => string
        >((asset) => {
            emitted.push(asset);
            return asset.fileName;
        });

        const generateBundle =
            typeof plugin.generateBundle === "function"
                ? plugin.generateBundle
                : plugin.generateBundle?.handler;
        await generateBundle?.call(
            { emitFile } as never,
            {} as never,
            {} as never,
            false,
        );

        const byName = new Map(emitted.map((e) => [e.fileName, e.source]));

        expect(byName.has("sitemap.xml")).toBe(true);
        expect(String(byName.get("sitemap.xml"))).toContain(
            "<loc>https://docs.example.com/docs</loc>",
        );

        expect(byName.has("rss.xml")).toBe(true);
        expect(String(byName.get("rss.xml"))).toContain('<rss version="2.0"');

        expect(byName.has("atom.xml")).toBe(true);
        expect(String(byName.get("atom.xml"))).toContain(
            '<feed xmlns="http://www.w3.org/2005/Atom">',
        );

        const homeOg = byName.get("og/docs.png");
        expect(homeOg).toBeInstanceOf(Uint8Array);
        expect(Array.from((homeOg as Uint8Array).slice(0, 8))).toEqual(
            PNG_MAGIC,
        );

        // Frontmatter ogImage: false should not emit an OG PNG.
        expect(byName.has("og/docs/no-og.png")).toBe(false);
    });
});
