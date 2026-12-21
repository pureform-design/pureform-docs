import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Plugin, ResolvedConfig } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    parseGitLogTimestamps,
    pureformDocs,
    resolveEditUrl,
    VIRTUAL_SOURCE_ID,
} from "./index.js";

const tempDirs: string[] = [];

function createTempDocsDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "pf-docs-vite-meta-"));
    tempDirs.push(dir);
    return dir;
}

afterEach(() => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) rmSync(dir, { recursive: true, force: true });
    }
});

describe("parseGitLogTimestamps", () => {
    it("keeps the latest commit timestamp per file under the docs prefix", () => {
        const log = [
            "\x002026-04-10T12:00:00Z",
            "apps/docs/content/docs/index.mdx",
            "apps/docs/content/docs/guides/start.mdx",
            "README.md",
            "\x002026-03-01T08:00:00Z",
            "apps/docs/content/docs/index.mdx",
            "apps/docs/content/docs/guides/old.mdx",
        ].join("\n");

        const map = parseGitLogTimestamps(log, "apps/docs/content/docs");
        expect(map.get("index.mdx")).toBe("2026-04-10T12:00:00Z");
        expect(map.get("guides/start.mdx")).toBe("2026-04-10T12:00:00Z");
        expect(map.get("guides/old.mdx")).toBe("2026-03-01T08:00:00Z");
        expect(map.has("README.md")).toBe(false);
    });
});

describe("resolveEditUrl", () => {
    it("supports string base URLs, object config, and callback functions", () => {
        expect(
            resolveEditUrl(
                "guides/intro.mdx",
                "https://github.com/org/repo/edit/main/docs/",
            ),
        ).toBe("https://github.com/org/repo/edit/main/docs/guides/intro.mdx");

        expect(
            resolveEditUrl("guides/intro.mdx", {
                baseUrl: "https://github.com/org/repo/edit/main/docs",
            }),
        ).toBe("https://github.com/org/repo/edit/main/docs/guides/intro.mdx");

        expect(
            resolveEditUrl("guides/intro.mdx", (p) => `https://cms.dev/${p}`),
        ).toBe("https://cms.dev/guides/intro.mdx");

        expect(resolveEditUrl("guides/intro.mdx", undefined)).toBeUndefined();
    });
});

describe("pureformDocs build-time metadata & link check", () => {
    function getDocsPlugin(
        options: Parameters<typeof pureformDocs>[0],
    ): Plugin {
        const plugins = pureformDocs({ ...options, mdx: false });
        const plugin = plugins[0] as Plugin;
        return plugin;
    }

    it("emits readingTime and editUrl in virtual:pureform-docs/source", async () => {
        const dir = createTempDocsDir();
        writeFileSync(
            join(dir, "index.mdx"),
            `---\ntitle: Home\n---\n\n${Array.from({ length: 250 }, () => "hello").join(" ")}\n`,
        );

        const plugin = getDocsPlugin({
            dir,
            baseUrl: "/docs",
            editLink: "https://github.com/org/repo/edit/main/docs",
            lastUpdated: { fallbackToFsMtime: true },
        });

        const configResolved = plugin.configResolved as (
            config: ResolvedConfig,
        ) => Promise<void>;
        await configResolved({ root: dir } as ResolvedConfig);

        const resolveId = plugin.resolveId as (id: string) => string | null;
        const resolvedId = resolveId(VIRTUAL_SOURCE_ID);
        expect(resolvedId).toBeTruthy();

        const load = plugin.load as (id: string) => Promise<string | null>;
        const code = await load(resolvedId!);
        expect(code).toContain('readingTime: {"minutes":2,"words":250}');
        expect(code).toContain(
            'editUrl: "https://github.com/org/repo/edit/main/docs/index.mdx"',
        );
        expect(code).toContain("lastModified: ");
    });

    it("warns or errors in buildStart when broken internal links are found", async () => {
        const dir = createTempDocsDir();
        writeFileSync(
            join(dir, "index.mdx"),
            "---\ntitle: Home\n---\n\nSee [broken](./does-not-exist).\n",
        );

        const warnPlugin = getDocsPlugin({
            dir,
            baseUrl: "/docs",
            linkCheck: { onBrokenLinks: "warn" },
        });
        await (
            warnPlugin.configResolved as (c: ResolvedConfig) => Promise<void>
        )({ root: dir } as ResolvedConfig);

        const warnSpy = vi.fn<(msg: string) => void>();
        const errorSpy = vi.fn<(msg: string) => void>();
        const runBuildStart = async (plugin: Plugin) => {
            const hook = plugin.buildStart as unknown as (this: {
                warn: typeof warnSpy;
                error: typeof errorSpy;
            }) => Promise<void>;
            await hook.call({ warn: warnSpy, error: errorSpy });
        };

        await runBuildStart(warnPlugin);

        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy.mock.calls[0]?.[0]).toContain("./does-not-exist");
        expect(errorSpy).not.toHaveBeenCalled();

        const errorPlugin = getDocsPlugin({
            dir,
            baseUrl: "/docs",
            linkCheck: { onBrokenLinks: "error" },
        });
        await (
            errorPlugin.configResolved as (c: ResolvedConfig) => Promise<void>
        )({ root: dir } as ResolvedConfig);

        await runBuildStart(errorPlugin);

        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy.mock.calls[0]?.[0]).toContain("missing page");
    });
});
