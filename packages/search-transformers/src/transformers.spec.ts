import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { createFileEmbeddingCache } from "./cache.js";
import {
    createTransformersEmbedder,
    createTransformersHybridSearchEngine,
    type TransformersModuleLike,
} from "./index.js";

function createMockTransformersModule(): {
    readonly mod: TransformersModuleLike;
    readonly pipelineCalls: number[];
    readonly extractorCalls: (string | readonly string[])[];
} {
    const pipelineCalls: number[] = [];
    const extractorCalls: (string | readonly string[])[] = [];

    const mod: TransformersModuleLike = {
        env: {},
        async pipeline(_task, _model) {
            pipelineCalls.push(1);
            return async (texts) => {
                extractorCalls.push(texts);
                const list = Array.isArray(texts) ? texts : [texts];
                const flat = new Float32Array(list.length * 3);
                list.forEach((text, i) => {
                    const lower = String(text).toLowerCase();
                    flat[i * 3 + 0] = lower.includes("search") ? 1 : 0.1;
                    flat[i * 3 + 1] = lower.includes("theme") ? 1 : 0.1;
                    flat[i * 3 + 2] = lower.includes("deploy") ? 1 : 0.1;
                });
                return { data: flat, dims: [list.length, 3] };
            };
        },
    };

    return { mod, pipelineCalls, extractorCalls };
}

describe("createTransformersEmbedder", () => {
    it("lazily loads the pipeline once, applies prefixes, and normalizes vectors", async () => {
        const { mod, pipelineCalls, extractorCalls } =
            createMockTransformersModule();
        const embedder = createTransformersEmbedder({
            model: "test/mini",
            queryPrefix: "query: ",
            documentPrefix: "passage: ",
            loadModule: vi.fn<() => Promise<TransformersModuleLike>>(
                async () => mod,
            ),
        });

        expect(embedder.isReady?.()).toBe(false);
        await embedder.preload?.();
        expect(embedder.isReady?.()).toBe(true);
        expect(pipelineCalls).toHaveLength(1);

        const docVecs = await embedder.embed(["search guide", "theme guide"], {
            kind: "document",
        });
        expect(docVecs).toHaveLength(2);
        expect(extractorCalls[0]).toEqual([
            "passage: search guide",
            "passage: theme guide",
        ]);

        const queryVecs = await embedder.embed(["search"], { kind: "query" });
        expect(queryVecs).toHaveLength(1);
        expect(extractorCalls[1]).toEqual(["query: search"]);
        // Still only initialized once.
        expect(pipelineCalls).toHaveLength(1);
    });

    it("wires into createTransformersHybridSearchEngine", async () => {
        const { mod } = createMockTransformersModule();
        const engine = createTransformersHybridSearchEngine({
            embedder: {
                model: "test/mini",
                loadModule: async () => mod,
            },
        });

        await engine.index([
            {
                id: "/docs/search",
                url: "/docs/search",
                title: "Search",
                headings: [],
                content: "Configure hybrid search.",
            },
            {
                id: "/docs/theme",
                url: "/docs/theme",
                title: "Theme",
                headings: [],
                content: "Configure dark theme.",
            },
        ]);

        const hits = await engine.search({ query: "search" });
        expect(hits[0]?.url).toBe("/docs/search");
    });

    it("offloads preload and embed to a Web Worker when provided", async () => {
        const listeners: Record<string, ((event: unknown) => void)[]> = {};
        const posted: unknown[] = [];
        const progressEvents: unknown[] = [];

        const mockWorker = {
            addEventListener(type: string, fn: (event: unknown) => void) {
                listeners[type] = [...(listeners[type] ?? []), fn];
            },
            postMessage(msg: { readonly id: number; readonly type: string }) {
                posted.push(msg);
                const emit = (data: unknown) => {
                    for (const fn of listeners.message ?? []) {
                        fn({ data });
                    }
                };
                if (msg.type === "preload") {
                    emit({ type: "progress", info: { progress: 100 } });
                    emit({ id: msg.id, type: "preload-result", ok: true });
                } else if (msg.type === "embed") {
                    emit({
                        id: msg.id,
                        type: "embed-result",
                        ok: true,
                        vectors: [new Float32Array([0.6, 0.8])],
                    });
                }
            },
        };

        const embedder = createTransformersEmbedder({
            model: "test/worker",
            createWorker: () => mockWorker as unknown as Worker,
            onProgress: (info) => progressEvents.push(info),
        });

        expect(embedder.isReady?.()).toBe(false);
        await embedder.preload?.();
        expect(embedder.isReady?.()).toBe(true);
        expect(progressEvents).toHaveLength(1);

        const vectors = await embedder.embed(["hello"], { kind: "query" });
        expect(vectors).toHaveLength(1);
        expect(vectors[0]?.[0]).toBeCloseTo(0.6, 5);
        expect(posted).toHaveLength(2);
    });
});

describe("createFileEmbeddingCache", () => {
    it("persists and reloads Float32Array vectors across instances", async () => {
        const dir = await mkdtemp(path.join(os.tmpdir(), "pf-embed-cache-"));
        try {
            const cachePath = path.join(dir, "embeddings.json");
            const cache1 = createFileEmbeddingCache(cachePath);
            await cache1.set("k1", new Float32Array([0.5, 0.25, -0.75]));
            await cache1.flush?.();

            const cache2 = createFileEmbeddingCache(cachePath);
            const restored = await cache2.get("k1");
            expect(restored).toBeInstanceOf(Float32Array);
            expect(restored?.[0]).toBeCloseTo(0.5, 4);
            expect(restored?.[1]).toBeCloseTo(0.25, 4);
            expect(restored?.[2]).toBeCloseTo(-0.75, 4);
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    });
});
