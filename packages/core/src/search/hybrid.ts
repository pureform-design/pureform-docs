import type {
    SearchDocument,
    SearchEngine,
    SearchHit,
    SearchQuery,
} from "../types.js";
import {
    createBuiltinSearchEngine,
    type BuiltinSearchIndexData,
} from "./builtin.js";
import {
    createSemanticSearchEngine,
    type SearchEmbedder,
    type SemanticSearchEngineOptions,
    type SemanticSearchIndexData,
} from "./semantic.js";

export interface HybridSearchIndexData<
    TLexical = BuiltinSearchIndexData,
    TSemantic = SemanticSearchIndexData,
> {
    readonly version: 1;
    readonly lexical: TLexical;
    readonly semantic: TSemantic;
}

export interface HybridSearchEngineOptions<
    TLexical = BuiltinSearchIndexData,
    TSemantic = SemanticSearchIndexData,
> {
    /** Lexical search engine (defaults to `createBuiltinSearchEngine()`). */
    readonly lexical?: SearchEngine<TLexical> | undefined;
    /** Semantic search engine. If omitted, `embedder` is used to build one automatically. */
    readonly semantic?: SearchEngine<TSemantic> | undefined;
    /** Convenience shorthand for creating a default `createSemanticSearchEngine({ embedder })`. */
    readonly embedder?: SearchEmbedder | undefined;
    /** Extra options passed when constructing the default semantic engine from `embedder`. */
    readonly semanticOptions?:
        | Omit<SemanticSearchEngineOptions, "embedder">
        | undefined;
    /** Reciprocal Rank Fusion constant `k` (defaults to `60`). */
    readonly rrfK?: number | undefined;
    /** Weight applied to lexical RRF rank contribution (defaults to `1`). */
    readonly lexicalWeight?: number | undefined;
    /** Weight applied to semantic RRF rank contribution (defaults to `1`). */
    readonly semanticWeight?: number | undefined;
    /**
     * Controls how browser-local lazy embedders behave on the first search:
     * - `"blocking"` (default): await both lexical and semantic search before returning.
     * - `"non-blocking"`: if `embedder.isReady()` is false, return lexical hits immediately
     *   and kick off `embedder.preload()` in the background for subsequent searches.
     */
    readonly semanticMode?: "blocking" | "non-blocking" | undefined;
    /**
     * When `true` (default), semantic search errors fall back to lexical hits instead of rejecting.
     */
    readonly fallbackToLexical?: boolean | undefined;
}

function hitKey(hit: SearchHit): string {
    const hashIdx = hit.url.indexOf("#");
    return hashIdx === -1 ? hit.url : hit.url.slice(0, hashIdx);
}

/**
 * Fuse lexical and semantic hit lists using Reciprocal Rank Fusion (RRF).
 * Documents matched by both engines are naturally promoted and retain the richest hit metadata.
 */
export function fuseSearchHitsRrf(
    lexicalHits: readonly SearchHit[],
    semanticHits: readonly SearchHit[],
    options: {
        readonly rrfK?: number | undefined;
        readonly lexicalWeight?: number | undefined;
        readonly semanticWeight?: number | undefined;
        readonly limit?: number | undefined;
    } = {},
): readonly SearchHit[] {
    const k = Math.max(1, options.rrfK ?? 60);
    const lexicalWeight = options.lexicalWeight ?? 1;
    const semanticWeight = options.semanticWeight ?? 1;
    const limit = options.limit ?? 10;

    const merged = new Map<
        string,
        {
            hit: SearchHit;
            score: number;
            hasLexical: boolean;
        }
    >();

    for (let i = 0; i < lexicalHits.length; i++) {
        const hit = lexicalHits[i]!;
        const key = hitKey(hit);
        const rrf = lexicalWeight / (k + i + 1);
        const existing = merged.get(key);
        if (existing) {
            existing.score += rrf;
            existing.hasLexical = true;
        } else {
            merged.set(key, { hit, score: rrf, hasLexical: true });
        }
    }

    for (let i = 0; i < semanticHits.length; i++) {
        const hit = semanticHits[i]!;
        const key = hitKey(hit);
        const rrf = semanticWeight / (k + i + 1);
        const existing = merged.get(key);
        if (existing) {
            existing.score += rrf;
            // Prefer semantic heading deep-link if lexical only matched the page root.
            if (existing.hit.type === "page" && hit.type === "heading") {
                existing.hit = hit;
            }
        } else {
            merged.set(key, { hit, score: rrf, hasLexical: false });
        }
    }

    return [...merged.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(({ hit, score }) => ({
            ...hit,
            score,
        }));
}

/**
 * Create a hybrid search engine combining a lexical engine (BM25/Orama/MiniSearch)
 * with a semantic vector engine via Reciprocal Rank Fusion (RRF).
 */
export function createHybridSearchEngine<
    TLexical = BuiltinSearchIndexData,
    TSemantic = SemanticSearchIndexData,
>(
    options: HybridSearchEngineOptions<TLexical, TSemantic>,
): SearchEngine<HybridSearchIndexData<TLexical, TSemantic>> {
    const lexical = (options.lexical ??
        createBuiltinSearchEngine()) as SearchEngine<TLexical>;

    const semantic = (options.semantic ??
        (options.embedder
            ? createSemanticSearchEngine({
                  embedder: options.embedder,
                  ...options.semanticOptions,
              })
            : undefined)) as SearchEngine<TSemantic> | undefined;

    if (!semantic) {
        throw new Error(
            "createHybridSearchEngine requires either `semantic` or `embedder`.",
        );
    }

    const rrfK = options.rrfK ?? 60;
    const lexicalWeight = options.lexicalWeight ?? 1;
    const semanticWeight = options.semanticWeight ?? 1;
    const semanticMode = options.semanticMode ?? "blocking";
    const fallbackToLexical = options.fallbackToLexical ?? true;
    const embedder = options.embedder;

    let preloadStarted = false;

    const triggerPreload = () => {
        if (preloadStarted || !embedder?.preload) return;
        preloadStarted = true;
        void embedder.preload().catch(() => {
            preloadStarted = false;
        });
    };

    return {
        name: `hybrid:${lexical.name}+${semantic.name}`,

        async index(documents: readonly SearchDocument[]): Promise<void> {
            await Promise.all([
                lexical.index(documents),
                semantic.index(documents),
            ]);
        },

        async search(query: SearchQuery): Promise<readonly SearchHit[]> {
            const limit = query.limit ?? 10;
            const expandedQuery: SearchQuery = {
                ...query,
                limit: Math.max(limit * 2, 20),
            };

            if (
                semanticMode === "non-blocking" &&
                embedder?.isReady &&
                !embedder.isReady()
            ) {
                triggerPreload();
                const lexicalOnly = await lexical.search(query);
                return lexicalOnly.slice(0, limit);
            }

            const lexicalPromise = Promise.resolve(
                lexical.search(expandedQuery),
            );
            const semanticPromise = Promise.resolve()
                .then(() => semantic.search(expandedQuery))
                .catch((error) => {
                    if (fallbackToLexical) return [] as readonly SearchHit[];
                    throw error;
                });

            const [lexicalHits, semanticHits] = await Promise.all([
                lexicalPromise,
                semanticPromise,
            ]);

            if (semanticHits.length === 0) {
                return lexicalHits.slice(0, limit);
            }

            return fuseSearchHitsRrf(lexicalHits, semanticHits, {
                rrfK,
                lexicalWeight,
                semanticWeight,
                limit,
            });
        },

        async serialize(): Promise<HybridSearchIndexData<TLexical, TSemantic>> {
            const [lexicalData, semanticData] = await Promise.all([
                lexical.serialize(),
                semantic.serialize(),
            ]);
            return {
                version: 1,
                lexical: lexicalData,
                semantic: semanticData,
            };
        },

        async deserialize(
            data: HybridSearchIndexData<TLexical, TSemantic>,
        ): Promise<void> {
            if (!data || data.version !== 1) return;
            await Promise.all([
                lexical.deserialize(data.lexical),
                semantic.deserialize(data.semantic),
            ]);
        },
    };
}
