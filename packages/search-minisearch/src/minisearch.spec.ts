import type { SearchDocument } from "@pureform-docs/core";
import { describe, expect, it } from "vitest";

import { createMiniSearchEngine } from "./index.js";

const SAMPLE_DOCS: readonly SearchDocument[] = [
    {
        id: "en:/docs",
        url: "/docs",
        title: "Introduction",
        description: "Welcome to pureform-docs",
        locale: "en",
        tag: "general",
        headings: [{ id: "overview", content: "Overview" }],
        content: "Welcome to pureform-docs overview.",
    },
    {
        id: "en:/docs/guides/routing",
        url: "/docs/guides/routing",
        title: "Routing",
        description: "Configure routing adapters",
        locale: "en",
        tag: "guides",
        headings: [{ id: "adapters", content: "Router Adapters" }],
        content: "Configure Solid Start and TanStack Start routing adapters.",
    },
    {
        id: "ja:/ja/docs",
        url: "/ja/docs",
        title: "イントロ",
        description: "pureform-docs ガイド",
        locale: "ja",
        tag: "general",
        headings: [],
        content: "pureform-docs routing guide in Japanese.",
    },
];

describe("@pureform-docs/search-minisearch", () => {
    it("indexes, ranks, filters by locale/tag, and round-trips serialization", async () => {
        const engine = createMiniSearchEngine();
        expect(engine.name).toBe("minisearch");
        await engine.index(SAMPLE_DOCS);

        const hits = await engine.search({ query: "routing", locale: "en" });
        expect(hits.length).toBeGreaterThan(0);
        expect(hits[0]?.url).toBe("/docs/guides/routing");

        expect(await engine.search({ query: "   " })).toEqual([]);
        expect(await engine.search({ query: "zzzznotfound" })).toEqual([]);

        const tagFiltered = await engine.search({
            query: "pureform",
            tag: "general",
            locale: "en",
        });
        expect(tagFiltered.every((h) => h.url === "/docs")).toBe(true);

        const serialized = await engine.serialize();
        const restored = createMiniSearchEngine();
        await restored.deserialize(serialized);

        const restoredHits = await restored.search({
            query: "routing",
            locale: "en",
        });
        expect(restoredHits[0]?.url).toBe("/docs/guides/routing");
    });
});
