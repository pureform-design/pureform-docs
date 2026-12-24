import { describe, expect, it, vi } from "vitest";

import type { SearchDocument } from "../types.js";
import { createBuiltinSearchEngine } from "./builtin.js";
import { chunkSearchDocument, hashChunkText } from "./chunking.js";
import { createHybridSearchEngine, fuseSearchHitsRrf } from "./hybrid.js";
import {
    createOpenAICompatibleEmbedder,
    createSemanticSearchEngine,
    type EmbeddingCache,
    type SearchEmbedder,
} from "./semantic.js";

/**
 * Deterministic toy embedder mapping semantic concepts to 4-dim unit vectors
 * so tests can assert conceptual matches without any exact lexical overlap.
 */
function createToyEmbedder(
    options: {
        readonly ready?: boolean;
        readonly failOnQuery?: boolean;
    } = {},
): SearchEmbedder & {
    setReady: (next: boolean) => void;
    embedCalls: number;
    preloadCalls: number;
} {
    let ready = options.ready ?? true;
    const state = {
        embedCalls: 0,
        preloadCalls: 0,
        id: "toy-v1",
        dimensions: 4,
        setReady(next: boolean) {
            ready = next;
        },
        isReady() {
            return ready;
        },
        async preload() {
            state.preloadCalls++;
            ready = true;
        },
        async embed(
            texts: readonly string[],
            embedOptions?: { readonly kind?: "document" | "query" | undefined },
        ) {
            state.embedCalls++;
            if (options.failOnQuery && embedOptions?.kind === "query") {
                throw new Error("embedder offline");
            }
            return texts.map((text) => {
                const lower = text.toLowerCase();
                const vec = new Float32Array(4);
                // Dimension 0: auth / login / credentials
                if (/(auth|login|token|credential|sign in|oauth)/.test(lower)) {
                    vec[0] = 1;
                }
                // Dimension 1: styling / theme / css / colors
                if (/(style|theme|css|panda|color|dark mode)/.test(lower)) {
                    vec[1] = 1;
                }
                // Dimension 2: deploy / hosting / static / cdn
                if (
                    /(deploy|hosting|static|cdn|cloudflare|launchpad)/.test(
                        lower,
                    )
                ) {
                    vec[2] = 1;
                }
                // Dimension 3: search / indexing / bm25
                if (/(search|index|orama|minisearch|bm25|vector)/.test(lower)) {
                    vec[3] = 1;
                }
                if (
                    vec[0] === 0 &&
                    vec[1] === 0 &&
                    vec[2] === 0 &&
                    vec[3] === 0
                ) {
                    vec[0] = 0.25;
                    vec[1] = 0.25;
                    vec[2] = 0.25;
                    vec[3] = 0.25;
                }
                return vec;
            });
        },
    };
    return state;
}

const SAMPLE_DOCS: readonly SearchDocument[] = [
    {
        id: "/docs/auth",
        url: "/docs/auth",
        title: "Authentication",
        description: "Verify API tokens and OAuth credentials.",
        locale: "en",
        tag: "how-to",
        headings: [
            { id: "oauth", content: "OAuth setup" },
            { id: "tokens", content: "Token rotation" },
        ],
        content:
            "Authentication guide. OAuth setup configures client credentials. Token rotation refreshes expired secrets safely.",
    },
    {
        id: "/docs/styling",
        url: "/docs/styling",
        title: "Styling and Themes",
        description: "Customize colors and Panda CSS tokens.",
        locale: "en",
        tag: "how-to",
        headings: [{ id: "dark-mode", content: "Dark mode" }],
        content:
            "Customize colors with Panda CSS tokens. Dark mode switches surface palettes automatically.",
    },
    {
        id: "/docs/deploy",
        url: "/docs/deploy",
        title: "Deployment",
        description: "Publish static sites to a CDN or Launchpad.",
        locale: "en",
        tag: "guides",
        headings: [],
        content:
            "Build static assets and publish to Cloudflare Pages or Launchpad.",
    },
];

describe("chunkSearchDocument", () => {
    it("segments documents by headings and preserves #headingId URLs", () => {
        const chunks = chunkSearchDocument(SAMPLE_DOCS[0]!);
        expect(chunks.length).toBeGreaterThanOrEqual(2);
        const oauthChunk = chunks.find((c) => c.headingId === "oauth");
        expect(oauthChunk).toBeDefined();
        expect(oauthChunk?.url).toBe("/docs/auth#oauth");
        expect(oauthChunk?.heading).toBe("OAuth setup");
    });

    it("produces stable hashes for identical text", () => {
        expect(hashChunkText("hello world")).toBe(hashChunkText("hello world"));
        expect(hashChunkText("hello world")).not.toBe(
            hashChunkText("hello world!"),
        );
    });
});

describe("createSemanticSearchEngine", () => {
    it("matches conceptual queries without exact lexical overlap and round-trips int8 serialization", async () => {
        const embedder = createToyEmbedder();
        const engine = createSemanticSearchEngine({
            embedder,
            quantization: "int8",
        });

        await engine.index(SAMPLE_DOCS);
        const serialized = await engine.serialize();
        expect(serialized.version).toBe(1);
        expect(serialized.quantization).toBe("int8");
        expect(serialized.dimensions).toBe(4);
        expect(serialized.vectors.length).toBeGreaterThan(0);

        const restored = createSemanticSearchEngine({ embedder });
        await restored.deserialize(serialized);

        // "sign in" does not appear verbatim in SAMPLE_DOCS[0], yet shares dimension 0.
        const hits = await restored.search({ query: "sign in", limit: 3 });
        expect(hits.length).toBeGreaterThan(0);
        expect(hits[0]?.url.startsWith("/docs/auth")).toBe(true);
    });

    it("uses EmbeddingCache to skip re-embedding unchanged chunks", async () => {
        const store = new Map<string, Float32Array>();
        const cache: EmbeddingCache = {
            get: (k) => store.get(k),
            set: (k, v) => {
                store.set(k, v);
            },
        };
        const embedder = createToyEmbedder();
        const engine = createSemanticSearchEngine({ embedder, cache });

        await engine.index(SAMPLE_DOCS);
        const firstCalls = embedder.embedCalls;
        expect(firstCalls).toBeGreaterThan(0);

        await engine.index(SAMPLE_DOCS);
        expect(embedder.embedCalls).toBe(firstCalls);
    });

    it("respects locale and tag filters", async () => {
        const embedder = createToyEmbedder();
        const engine = createSemanticSearchEngine({ embedder });
        await engine.index(SAMPLE_DOCS);

        const hits = await engine.search({
            query: "sign in",
            tag: "guides",
        });
        expect(hits.every((h) => h.url === "/docs/deploy")).toBe(true);
    });
});

describe("createHybridSearchEngine", () => {
    it("fuses lexical and semantic results with RRF and round-trips serialization", async () => {
        const embedder = createToyEmbedder();
        const engine = createHybridSearchEngine({
            lexical: createBuiltinSearchEngine(),
            embedder,
        });

        await engine.index(SAMPLE_DOCS);
        const serialized = await engine.serialize();

        const restored = createHybridSearchEngine({
            lexical: createBuiltinSearchEngine(),
            embedder,
        });
        await restored.deserialize(serialized);

        // Conceptual query with zero lexical hits still finds /docs/auth via semantic search.
        const semanticHits = await restored.search({ query: "sign in" });
        expect(semanticHits[0]?.url.startsWith("/docs/auth")).toBe(true);

        // Combined lexical + semantic query finds /docs/styling at rank 1.
        const hybridHits = await restored.search({ query: "panda dark mode" });
        expect(hybridHits[0]?.url.startsWith("/docs/styling")).toBe(true);
    });

    it("returns instant lexical hits and triggers background preload in non-blocking mode", async () => {
        const embedder = createToyEmbedder({ ready: false });
        const engine = createHybridSearchEngine({
            lexical: createBuiltinSearchEngine(),
            embedder,
            semanticMode: "non-blocking",
        });

        await engine.index(SAMPLE_DOCS);
        embedder.setReady(false);

        const firstHits = await engine.search({ query: "Panda" });
        expect(firstHits.length).toBeGreaterThan(0);
        expect(firstHits[0]?.url.startsWith("/docs/styling")).toBe(true);
        expect(embedder.preloadCalls).toBe(1);

        // After preload resolves, semantic queries work.
        await Promise.resolve();
        const secondHits = await engine.search({ query: "sign in" });
        expect(secondHits[0]?.url.startsWith("/docs/auth")).toBe(true);
    });

    it("falls back to lexical hits when semantic embedder fails", async () => {
        const embedder = createToyEmbedder({ failOnQuery: true });
        const engine = createHybridSearchEngine({
            lexical: createBuiltinSearchEngine(),
            embedder,
            fallbackToLexical: true,
        });

        await engine.index(SAMPLE_DOCS);
        const hits = await engine.search({ query: "Panda" });
        expect(hits.length).toBeGreaterThan(0);
        expect(hits[0]?.url.startsWith("/docs/styling")).toBe(true);
    });

    it("boosts documents matched by both lexical and semantic engines in fuseSearchHitsRrf", () => {
        const fused = fuseSearchHitsRrf(
            [
                {
                    id: "a",
                    url: "/docs/a",
                    type: "page",
                    title: "A",
                    content: "A",
                    score: 10,
                },
                {
                    id: "b",
                    url: "/docs/b",
                    type: "page",
                    title: "B",
                    content: "B",
                    score: 5,
                },
            ],
            [
                {
                    id: "b#sec",
                    url: "/docs/b#sec",
                    type: "heading",
                    title: "B",
                    content: "Section",
                    score: 0.9,
                },
                {
                    id: "c",
                    url: "/docs/c",
                    type: "page",
                    title: "C",
                    content: "C",
                    score: 0.8,
                },
            ],
        );

        expect(fused[0]?.url).toBe("/docs/b#sec");
        expect(fused[0]?.type).toBe("heading");
    });
});

describe("createOpenAICompatibleEmbedder", () => {
    it("posts to /embeddings and normalizes returned vectors in index order", async () => {
        const mockFetch = vi.fn<typeof fetch>(async () => {
            return new Response(
                JSON.stringify({
                    data: [
                        { index: 1, embedding: [0, 3, 4] },
                        { index: 0, embedding: [3, 4, 0] },
                    ],
                }),
                { status: 200 },
            );
        });

        const embedder = createOpenAICompatibleEmbedder({
            model: "text-embedding-3-small",
            baseUrl: "https://example.test/v1/",
            apiKey: "sk-test",
            fetch: mockFetch as unknown as typeof fetch,
        });

        const vecs = await embedder.embed(["first", "second"]);
        expect(mockFetch).toHaveBeenCalledWith(
            "https://example.test/v1/embeddings",
            expect.objectContaining({ method: "POST" }),
        );
        expect(vecs).toHaveLength(2);
        expect(vecs[0]?.[0]).toBeCloseTo(0.6, 5);
        expect(vecs[0]?.[1]).toBeCloseTo(0.8, 5);
        expect(vecs[1]?.[1]).toBeCloseTo(0.6, 5);
        expect(vecs[1]?.[2]).toBeCloseTo(0.8, 5);
    });
});
