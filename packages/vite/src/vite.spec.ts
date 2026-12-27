import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Plugin, ResolvedConfig } from "vite";
import { afterEach, describe, expect, it } from "vitest";

import {
    discoverDocsFiles,
    extractTocFromMarkdown,
    pureformDocs,
    VIRTUAL_AUTO_INDEX_PREFIX,
    VIRTUAL_LLMS_ID,
    VIRTUAL_SEARCH_ID,
    VIRTUAL_SOURCE_ID,
} from "./index.js";

const tempDirs: string[] = [];

function createFixtureDir(): string {
    const root = mkdtempSync(join(tmpdir(), "pureform-docs-vite-"));
    tempDirs.push(root);

    const docsDir = join(root, "content", "docs");
    const guidesDir = join(docsDir, "guides");
    mkdirSync(guidesDir, { recursive: true });

    writeFileSync(
        join(docsDir, "index.mdx"),
        `---
title: Introduction
description: Welcome to pureform-docs
---

# Introduction

## Overview

Welcome to **pureform-docs**.

\`\`\`md
## Not a heading
\`\`\`

## Features
`,
    );

    writeFileSync(
        join(docsDir, "meta.json"),
        JSON.stringify({
            title: "Pureform Docs",
            pages: [
                "index",
                "---Guides---",
                "guides",
                "[GitHub](https://github.com/pureform-design/pureform-docs)",
            ],
        }),
    );

    writeFileSync(
        join(guidesDir, "meta.json"),
        JSON.stringify({
            title: "Guides",
            root: true,
            pages: ["getting-started", "...", "!draft-notes"],
        }),
    );

    writeFileSync(
        join(guidesDir, "getting-started.mdx"),
        `---
title: Getting Started
description: Quick start guide
---

## Installation

Run bun install.
`,
    );

    writeFileSync(
        join(guidesDir, "routing.mdx"),
        `---
title: Routing
description: Configure routing adapters
---

## Router Adapters

Solid Start and TanStack Start.
`,
    );

    writeFileSync(
        join(guidesDir, "draft-notes.mdx"),
        `---
title: Draft Notes
---

Draft only.
`,
    );

    return root;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) rmSync(dir, { recursive: true, force: true });
    }
});

describe("@pureform-docs/vite", () => {
    it("discovers mdx files, frontmatter, TOC (ignoring code fences), and meta.json", () => {
        const root = createFixtureDir();
        const discovered = discoverDocsFiles(join(root, "content", "docs"));

        expect(discovered.pages).toHaveLength(4);
        expect(discovered.metas).toHaveLength(2);

        const intro = discovered.pages.find((p) => p.filePath === "index.mdx");
        expect(intro?.frontmatter.title).toBe("Introduction");
        expect(intro?.toc).toEqual([
            { id: "overview", title: "Overview", depth: 2 },
            { id: "features", title: "Features", depth: 2 },
        ]);
    });

    it("extractTocFromMarkdown deduplicates repeated heading slugs", () => {
        const toc = extractTocFromMarkdown("## Setup\n\n## Setup\n\n### Deep");
        expect(toc).toEqual([
            { id: "setup", title: "Setup", depth: 2 },
            { id: "setup-1", title: "Setup", depth: 2 },
            { id: "deep", title: "Deep", depth: 3 },
        ]);
    });

    it("resolves virtual modules and emits llms + static search assets", async () => {
        const root = createFixtureDir();
        const plugins = pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            mdx: false,
        });
        const plugin = plugins[0] as Plugin;

        const configResolved = plugin.configResolved as (
            config: ResolvedConfig,
        ) => Promise<void>;
        await configResolved({ root } as ResolvedConfig);

        const resolveId = plugin.resolveId as (id: string) => string | null;
        const load = plugin.load as (id: string) => Promise<string | null>;

        const sourceId = resolveId(VIRTUAL_SOURCE_ID);
        expect(sourceId).toBe(`\0${VIRTUAL_SOURCE_ID}`);
        const sourceCode = await load(sourceId!);
        expect(sourceCode).toContain("createDocsSource");
        expect(sourceCode).toContain("guides/routing.mdx");

        const searchId = resolveId(VIRTUAL_SEARCH_ID);
        const searchCode = await load(searchId!);
        expect(searchCode).toContain("serializedIndex");
        expect(searchCode).toContain("Routing");

        const llmsId = resolveId(VIRTUAL_LLMS_ID);
        const llmsCode = await load(llmsId!);
        expect(llmsCode).toContain("llmsTxt");
        expect(llmsCode).toContain("/docs/guides/routing.md");

        const emitted: { fileName: string; source: string }[] = [];
        const generateBundle = plugin.generateBundle as (this: {
            emitFile: (file: {
                type: "asset";
                fileName: string;
                source: string;
            }) => void;
        }) => Promise<void>;

        await generateBundle.call({
            emitFile(file) {
                emitted.push({ fileName: file.fileName, source: file.source });
            },
        });

        const fileNames = emitted.map((f) => f.fileName);
        expect(fileNames).toContain("llms.txt");
        expect(fileNames).toContain("llms-full.txt");
        expect(fileNames).toContain("pureform-docs-search.json");
        expect(fileNames).toContain("docs/guides/routing.md");
    });

    it("auto-discovers Fumadocs-style docs.config.mjs when dir is omitted", async () => {
        const root = createFixtureDir();
        writeFileSync(
            join(root, "docs.config.mjs"),
            `export default { dir: "content/docs", baseUrl: "/reference", title: "Ref" };\n`,
        );

        const plugins = pureformDocs({ mdx: false });
        const plugin = plugins[0] as Plugin;
        const configResolved = plugin.configResolved as (
            config: ResolvedConfig,
        ) => Promise<void>;
        await configResolved({ root } as ResolvedConfig);

        const resolveId = plugin.resolveId as (id: string) => string | null;
        const load = plugin.load as (id: string) => Promise<string | null>;

        const sourceCode = await load(resolveId(VIRTUAL_SOURCE_ID)!);
        expect(sourceCode).toContain('baseUrl: "/reference"');
        expect(sourceCode).toContain('title: "Ref"');
    });

    it("defaults framework to auto and detects solid or react from Vite plugins", async () => {
        const root = createFixtureDir();
        const mdxSource = "# Hello\n\nParagraph.\n";
        const mdxId = join(root, "content", "docs", "index.mdx");

        const runMdxTransform = async (
            options: Parameters<typeof pureformDocs>[0],
            vitePlugins: readonly Plugin[],
        ) => {
            const plugins = pureformDocs(options);
            const mdxPlugin = plugins[1] as Plugin;
            const configResolved = mdxPlugin.configResolved as (
                config: ResolvedConfig,
            ) => void;
            configResolved({
                root,
                plugins: vitePlugins,
            } as unknown as ResolvedConfig);

            const transform = mdxPlugin.transform as (
                code: string,
                id: string,
            ) => Promise<{ code: string } | null>;
            const result = await transform.call({} as never, mdxSource, mdxId);
            return result?.code ?? "";
        };

        const solidCode = await runMdxTransform({ dir: "content/docs" }, [
            { name: "solid" },
        ]);
        expect(solidCode).toContain("@pureform-mdx/solid-web/provider");

        const reactCode = await runMdxTransform({ dir: "content/docs" }, [
            { name: "vite:react-babel" },
        ]);
        expect(reactCode).toContain("@pureform-mdx/react-web/provider");

        const explicitAutoCode = await runMdxTransform(
            { dir: "content/docs", framework: "auto" },
            [{ name: "vite:react-swc" }],
        );
        expect(explicitAutoCode).toContain("@pureform-mdx/react-web/provider");

        const explicitOverrideCode = await runMdxTransform(
            { dir: "content/docs", framework: "solid" },
            [{ name: "vite:react-babel" }],
        );
        expect(explicitOverrideCode).toContain(
            "@pureform-mdx/solid-web/provider",
        );
    }, 15_000);

    it("auto-generates folder index pages by default and respects autoIndex and meta.json index overrides", async () => {
        const root = createFixtureDir();

        // Default (autoIndex: true): generates guides/index.mdx from child frontmatter in meta.json order
        const defaultPlugins = pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            mdx: false,
        });
        const defaultPlugin = defaultPlugins[0] as Plugin;
        await (
            defaultPlugin.configResolved as (
                config: ResolvedConfig,
            ) => Promise<void>
        )({ root } as ResolvedConfig);

        const defaultResolve = defaultPlugin.resolveId as (
            id: string,
        ) => string | null;
        const defaultLoad = defaultPlugin.load as (
            id: string,
        ) => Promise<string | null>;

        const autoIndexId = `${VIRTUAL_AUTO_INDEX_PREFIX}guides/index.mdx`;
        const sourceCode = await defaultLoad(
            defaultResolve(VIRTUAL_SOURCE_ID)!,
        );
        expect(sourceCode).toContain(autoIndexId);
        expect(defaultResolve(autoIndexId)).toBe(autoIndexId);

        const autoMdx = await defaultLoad(autoIndexId);
        expect(autoMdx).toContain(
            "- [Getting Started](/docs/guides/getting-started) — Quick start guide",
        );
        expect(autoMdx).toContain(
            "- [Routing](/docs/guides/routing) — Configure routing adapters",
        );
        expect(autoMdx).not.toContain("Draft Notes");

        // Plugin-level autoIndex: false disables generation
        const disabledPlugins = pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            autoIndex: false,
            mdx: false,
        });
        const disabledPlugin = disabledPlugins[0] as Plugin;
        await (
            disabledPlugin.configResolved as (
                config: ResolvedConfig,
            ) => Promise<void>
        )({ root } as ResolvedConfig);
        const disabledSource = await (
            disabledPlugin.load as (id: string) => Promise<string | null>
        )(
            (disabledPlugin.resolveId as (id: string) => string | null)(
                VIRTUAL_SOURCE_ID,
            )!,
        );
        expect(disabledSource).not.toContain(autoIndexId);

        // Per-folder meta.json index: false disables generation for that folder even when autoIndex is true
        writeFileSync(
            join(root, "content", "docs", "guides", "meta.json"),
            JSON.stringify({
                title: "Guides",
                index: false,
                pages: ["getting-started", "...", "!draft-notes"],
            }),
        );
        const metaDisabledPlugins = pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            mdx: false,
        });
        const metaDisabledPlugin = metaDisabledPlugins[0] as Plugin;
        await (
            metaDisabledPlugin.configResolved as (
                config: ResolvedConfig,
            ) => Promise<void>
        )({ root } as ResolvedConfig);
        const metaDisabledSource = await (
            metaDisabledPlugin.load as (id: string) => Promise<string | null>
        )(
            (metaDisabledPlugin.resolveId as (id: string) => string | null)(
                VIRTUAL_SOURCE_ID,
            )!,
        );
        expect(metaDisabledSource).not.toContain(autoIndexId);

        // Explicit guides/index.mdx overrides auto-generation
        writeFileSync(
            join(root, "content", "docs", "guides", "meta.json"),
            JSON.stringify({
                title: "Guides",
                index: true,
                pages: ["getting-started", "...", "!draft-notes"],
            }),
        );
        writeFileSync(
            join(root, "content", "docs", "guides", "index.mdx"),
            "---\ntitle: Custom Guides\n---\n\nManual index.\n",
        );
        const manualPlugins = pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            mdx: false,
        });
        const manualPlugin = manualPlugins[0] as Plugin;
        await (
            manualPlugin.configResolved as (
                config: ResolvedConfig,
            ) => Promise<void>
        )({ root } as ResolvedConfig);
        const manualSource = await (
            manualPlugin.load as (id: string) => Promise<string | null>
        )(
            (manualPlugin.resolveId as (id: string) => string | null)(
                VIRTUAL_SOURCE_ID,
            )!,
        );
        expect(manualSource).not.toContain(autoIndexId);
        expect(manualSource).toContain("Custom Guides");
    });

    it("forwards rewriteLinksToMd options to mdxToMarkdown", () => {
        const root = createFixtureDir();
        const docsDir = join(root, "content", "docs");
        writeFileSync(
            join(docsDir, "links.mdx"),
            `---\ntitle: Links\n---\n\nSee [Guide](/docs/guides/getting-started) and [API](https://example.com).\n`,
        );

        const defaultDiscovered = discoverDocsFiles(docsDir);
        const defaultPage = defaultDiscovered.pages.find(
            (p) => p.filePath === "links.mdx",
        );
        expect(defaultPage?.markdown).toContain(
            "[Guide](/docs/guides/getting-started.md)",
        );

        const disabledDiscovered = discoverDocsFiles(docsDir, {
            rewriteLinksToMd: false,
        });
        const disabledPage = disabledDiscovered.pages.find(
            (p) => p.filePath === "links.mdx",
        );
        expect(disabledPage?.markdown).toContain(
            "[Guide](/docs/guides/getting-started)",
        );
        expect(disabledPage?.markdown).not.toContain("getting-started.md");

        const customDiscovered = discoverDocsFiles(docsDir, {
            rewriteLinksToMd: (href) =>
                href.startsWith("/docs/") ? `${href}.txt` : href,
        });
        const customPage = customDiscovered.pages.find(
            (p) => p.filePath === "links.mdx",
        );
        expect(customPage?.markdown).toContain(
            "[Guide](/docs/guides/getting-started.txt)",
        );
        expect(customPage?.markdown).toContain("[API](https://example.com)");
    });
});
