import { describe, expect, it, vi } from "vitest";

import { createDocsPageCache } from "./page-cache";
import { createDocsSource } from "./source";

function createTestSource(
    introLoad: () => Promise<unknown>,
    guideLoad: () => Promise<unknown>,
) {
    return createDocsSource({
        baseUrl: "/docs",
        pages: [
            {
                filePath: "index.mdx",
                frontmatter: { title: "Introduction" },
                toc: [],
                markdown: "# Introduction",
                load: introLoad,
            },
            {
                filePath: "guides/start.mdx",
                frontmatter: { title: "Quick Start" },
                toc: [],
                markdown: "# Quick Start",
                load: guideLoad,
            },
        ],
    });
}

describe("createDocsPageCache", () => {
    it("caches resolved page modules and deduplicates concurrent preloads", async () => {
        const introMod = { default: () => "intro" };
        const guideMod = { default: () => "guide" };
        const introLoad = vi.fn<() => Promise<unknown>>(async () => introMod);
        const guideLoad = vi.fn<() => Promise<unknown>>(async () => guideMod);

        const source = createTestSource(introLoad, guideLoad);
        const cache = createDocsPageCache<{ default: () => string }>(source);

        expect(cache.get([])).toBeUndefined();

        const [first, second] = await Promise.all([
            cache.preload([]),
            cache.preload([]),
        ]);

        expect(first).toBe(introMod);
        expect(second).toBe(introMod);
        expect(introLoad).toHaveBeenCalledTimes(1);
        expect(cache.get([])).toBe(introMod);

        const byUrl = await cache.preloadUrl("/docs/guides/start");
        expect(byUrl).toBe(guideMod);
        expect(cache.get(["guides", "start"])).toBe(guideMod);
        expect(await cache.preload(["missing"])).toBeUndefined();

        cache.clear();
        expect(cache.get([])).toBeUndefined();
    });

    it("evicts failed in-flight loads so subsequent attempts can retry", async () => {
        const mod = { default: () => "ok" };
        const load = vi
            .fn<() => Promise<unknown>>()
            .mockRejectedValueOnce(new Error("network"))
            .mockResolvedValueOnce(mod);

        const source = createTestSource(load, async () => mod);
        const cache = createDocsPageCache<{ default: () => string }>(source);

        await expect(cache.preload([])).rejects.toThrow("network");
        expect(cache.get([])).toBeUndefined();

        await expect(cache.preload([])).resolves.toBe(mod);
        expect(cache.get([])).toBe(mod);
        expect(load).toHaveBeenCalledTimes(2);
    });
});
