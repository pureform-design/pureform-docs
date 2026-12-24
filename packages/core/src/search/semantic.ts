import type {
    SearchDocument,
    SearchEngine,
    SearchHit,
    SearchQuery,
} from "../types.js";
import {
    chunkSearchDocument,
    hashChunkText,
    type ChunkSearchDocumentOptions,
    type SearchChunk,
} from "./chunking.js";

export interface SearchEmbedOptions {
    /** Whether the input represents indexed document chunks or a user search query. */
    readonly kind?: "document" | "query" | undefined;
    readonly signal?: AbortSignal | undefined;
}

/**
 * Provider-agnostic text embedding interface.
 * Implement this to plug in local ONNX/Transformers.js models, OpenAI, Ollama, or custom APIs.
 */
export interface SearchEmbedder {
    /** Stable model/provider identifier used to validate cached vectors. */
    readonly id: string;
    /** Optional known vector dimensionality. */
    readonly dimensions?: number | undefined;
    /** Embed one or more texts into dense float vectors. */
    embed(
        texts: readonly string[],
        options?: SearchEmbedOptions,
    ): Promise<readonly Float32Array[]>;
    /** Optional readiness probe for lazily-loaded browser models. */
    isReady?(): boolean;
    /** Optional background preloader for lazily-loaded browser models. */
    preload?(): Promise<void>;
}

/**
 * Optional persistence cache for chunk embeddings to avoid re-embedding unchanged docs on rebuild.
 */
export interface EmbeddingCache {
    get(
        key: string,
    ): Promise<Float32Array | undefined> | Float32Array | undefined;
    set(key: string, vector: Float32Array): Promise<void> | void;
    flush?(): Promise<void> | void;
}

export type VectorQuantization = "int8" | "float32";

export interface SerializedSemanticChunk {
    readonly id: string;
    readonly docId: string;
    readonly url: string;
    readonly title: string;
    readonly headingId?: string | undefined;
    readonly heading?: string | undefined;
    readonly snippet: string;
    readonly locale?: string | undefined;
    readonly tag?: string | undefined;
}

export interface SemanticSearchIndexData {
    readonly version: 1;
    readonly model: string;
    readonly dimensions: number;
    readonly quantization: VectorQuantization;
    readonly chunks: readonly SerializedSemanticChunk[];
    /** Base64-encoded packed Int8Array (for `"int8"`) or Float32Array (for `"float32"`). */
    readonly vectors: string;
    /** Per-chunk scale factors used to reconstruct int8-quantized unit vectors. */
    readonly scales?: readonly number[] | undefined;
}

export interface SemanticSearchEngineOptions {
    readonly embedder: SearchEmbedder;
    readonly chunking?: ChunkSearchDocumentOptions | undefined;
    /** Minimum cosine similarity score `[0, 1]` required for a hit (defaults to `0.2`). */
    readonly minScore?: number | undefined;
    /** Number of chunks embedded per batch during `index()` (defaults to `32`). */
    readonly batchSize?: number | undefined;
    /** Serialized vector precision (`"int8"` is 4x smaller; defaults to `"int8"`). */
    readonly quantization?: VectorQuantization | undefined;
    /** Optional embedding cache for fast incremental rebuilds. */
    readonly cache?: EmbeddingCache | undefined;
}

export interface OpenAICompatibleEmbedderOptions {
    /** Embedding model name (e.g. `"text-embedding-3-small"`, `"nomic-embed-text"`). */
    readonly model: string;
    /** Base URL of the OpenAI-compatible API (defaults to `"https://api.openai.com/v1"`). */
    readonly baseUrl?: string | undefined;
    /** Optional API key sent as `Authorization: Bearer <apiKey>`. */
    readonly apiKey?: string | undefined;
    /** Optional reduced embedding dimensions supported by some models. */
    readonly dimensions?: number | undefined;
    /** Extra HTTP headers to send with embedding requests. */
    readonly headers?: Readonly<Record<string, string>> | undefined;
    /** Custom `fetch` implementation for testing or non-global runtimes. */
    readonly fetch?: typeof globalThis.fetch | undefined;
}

export function normalizeVector(vec: ArrayLike<number>): Float32Array {
    const out = new Float32Array(vec.length);
    let sumSq = 0;
    for (let i = 0; i < vec.length; i++) {
        const v = vec[i] ?? 0;
        sumSq += v * v;
    }
    const norm = Math.sqrt(sumSq);
    if (norm > 0) {
        for (let i = 0; i < vec.length; i++) {
            out[i] = (vec[i] ?? 0) / norm;
        }
    }
    return out;
}

export function dotProduct(a: Float32Array, b: Float32Array): number {
    const len = Math.min(a.length, b.length);
    let sum = 0;
    for (let i = 0; i < len; i++) {
        sum += (a[i] ?? 0) * (b[i] ?? 0);
    }
    return sum;
}

export function cosineSimilarity(
    a: ArrayLike<number>,
    b: ArrayLike<number>,
): number {
    const len = Math.min(a.length, b.length);
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < len; i++) {
        const av = a[i] ?? 0;
        const bv = b[i] ?? 0;
        dot += av * bv;
        magA += av * av;
        magB += bv * bv;
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom > 0 ? dot / denom : 0;
}

function bytesToBase64(bytes: Uint8Array): string {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const slice = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...slice);
    }
    return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
    if (!encoded) return new Uint8Array(0);
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function packVectors(
    vectors: readonly Float32Array[],
    dimensions: number,
    quantization: VectorQuantization,
): {
    readonly vectors: string;
    readonly scales?: readonly number[] | undefined;
} {
    if (vectors.length === 0 || dimensions === 0) {
        return { vectors: "" };
    }

    if (quantization === "float32") {
        const packed = new Float32Array(vectors.length * dimensions);
        for (let i = 0; i < vectors.length; i++) {
            packed.set(vectors[i]!, i * dimensions);
        }
        return {
            vectors: bytesToBase64(
                new Uint8Array(
                    packed.buffer,
                    packed.byteOffset,
                    packed.byteLength,
                ),
            ),
        };
    }

    const packed = new Int8Array(vectors.length * dimensions);
    const scales: number[] = [];
    for (let i = 0; i < vectors.length; i++) {
        const vec = vectors[i]!;
        let maxAbs = 0;
        for (let j = 0; j < dimensions; j++) {
            const abs = Math.abs(vec[j] ?? 0);
            if (abs > maxAbs) maxAbs = abs;
        }
        const scale = maxAbs > 0 ? maxAbs / 127 : 1;
        scales.push(Number(scale.toPrecision(6)));
        const offset = i * dimensions;
        for (let j = 0; j < dimensions; j++) {
            const q = Math.round((vec[j] ?? 0) / scale);
            packed[offset + j] = Math.max(-127, Math.min(127, q));
        }
    }

    return {
        vectors: bytesToBase64(
            new Uint8Array(packed.buffer, packed.byteOffset, packed.byteLength),
        ),
        scales,
    };
}

function unpackVectors(data: SemanticSearchIndexData): Float32Array[] {
    const count = data.chunks.length;
    const dims = data.dimensions;
    if (count === 0 || dims === 0 || !data.vectors) return [];

    const bytes = base64ToBytes(data.vectors);
    const out: Float32Array[] = [];

    if (data.quantization === "float32") {
        const floats = new Float32Array(
            bytes.buffer,
            bytes.byteOffset,
            Math.floor(bytes.byteLength / 4),
        );
        for (let i = 0; i < count; i++) {
            out.push(floats.slice(i * dims, (i + 1) * dims));
        }
        return out;
    }

    const ints = new Int8Array(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength,
    );
    const scales = data.scales ?? [];
    for (let i = 0; i < count; i++) {
        const scale = scales[i] ?? 1 / 127;
        const vec = new Float32Array(dims);
        const offset = i * dims;
        for (let j = 0; j < dims; j++) {
            vec[j] = (ints[offset + j] ?? 0) * scale;
        }
        out.push(normalizeVector(vec));
    }
    return out;
}

function makeChunkSnippet(chunk: SearchChunk): string {
    const lines = chunk.content.split("\n");
    const body =
        lines.length > 1 ? lines.slice(1).join(" ").trim() : chunk.content;
    const clean = body.replace(/\s+/g, " ").trim();
    if (clean.length <= 160) return clean;
    return `${clean.slice(0, 157).trimEnd()}…`;
}

/**
 * Create a zero-dependency embedder for any OpenAI-compatible `/embeddings` endpoint
 * (OpenAI, Ollama, OpenRouter, vLLM, Azure, etc.).
 */
export function createOpenAICompatibleEmbedder(
    options: OpenAICompatibleEmbedderOptions,
): SearchEmbedder {
    const baseUrl = (options.baseUrl ?? "https://api.openai.com/v1").replace(
        /\/+$/,
        "",
    );
    const fetchImpl = options.fetch ?? globalThis.fetch;

    return {
        id: `openai:${options.model}${options.dimensions ? `:${options.dimensions}` : ""}`,
        ...(options.dimensions !== undefined
            ? { dimensions: options.dimensions }
            : {}),
        isReady: () => true,
        async embed(
            texts: readonly string[],
            embedOptions?: SearchEmbedOptions,
        ): Promise<readonly Float32Array[]> {
            if (texts.length === 0) return [];
            const headers: Record<string, string> = {
                "content-type": "application/json",
                ...options.headers,
            };
            if (options.apiKey) {
                headers.authorization = `Bearer ${options.apiKey}`;
            }

            const body: Record<string, unknown> = {
                model: options.model,
                input: texts,
            };
            if (options.dimensions !== undefined) {
                body.dimensions = options.dimensions;
            }

            const response = await fetchImpl(`${baseUrl}/embeddings`, {
                method: "POST",
                headers,
                body: JSON.stringify(body),
                ...(embedOptions?.signal !== undefined
                    ? { signal: embedOptions.signal }
                    : {}),
            });

            if (!response.ok) {
                throw new Error(
                    `Embedding request failed with status ${response.status}`,
                );
            }

            const payload = (await response.json()) as {
                readonly data?: readonly {
                    readonly index: number;
                    readonly embedding: readonly number[];
                }[];
            };

            const items = [...(payload.data ?? [])].sort(
                (a, b) => a.index - b.index,
            );
            return items.map((item) => normalizeVector(item.embedding));
        },
    };
}

/**
 * Semantic vector search engine built on a pluggable `SearchEmbedder`.
 * Supports heading-aware chunking, incremental caching, and compact int8/float32 serialization.
 */
export function createSemanticSearchEngine(
    options: SemanticSearchEngineOptions,
): SearchEngine<SemanticSearchIndexData> {
    const minScore = options.minScore ?? 0.2;
    const batchSize = Math.max(1, options.batchSize ?? 32);
    const quantization: VectorQuantization = options.quantization ?? "int8";

    let chunks: SerializedSemanticChunk[] = [];
    let vectors: Float32Array[] = [];
    let dimensions = options.embedder.dimensions ?? 0;

    return {
        name: "semantic",

        async index(documents: readonly SearchDocument[]): Promise<void> {
            const rawChunks: SearchChunk[] = [];
            for (const doc of documents) {
                rawChunks.push(...chunkSearchDocument(doc, options.chunking));
            }

            if (rawChunks.length === 0) {
                chunks = [];
                vectors = [];
                return;
            }

            const resolvedVectors = Array.from<Float32Array | undefined>({
                length: rawChunks.length,
            });
            const missingIndices: number[] = [];

            if (options.cache) {
                for (let i = 0; i < rawChunks.length; i++) {
                    const chunk = rawChunks[i]!;
                    const cacheKey = `${options.embedder.id}:${hashChunkText(chunk.content)}`;
                    const cached = await options.cache.get(cacheKey);
                    if (cached) {
                        resolvedVectors[i] = normalizeVector(cached);
                    } else {
                        missingIndices.push(i);
                    }
                }
            } else {
                for (let i = 0; i < rawChunks.length; i++) {
                    missingIndices.push(i);
                }
            }

            for (
                let offset = 0;
                offset < missingIndices.length;
                offset += batchSize
            ) {
                const batchIndices = missingIndices.slice(
                    offset,
                    offset + batchSize,
                );
                const texts = batchIndices.map(
                    (idx) => rawChunks[idx]!.content,
                );
                const embedded = await options.embedder.embed(texts, {
                    kind: "document",
                });

                for (let i = 0; i < batchIndices.length; i++) {
                    const idx = batchIndices[i]!;
                    const vec = embedded[i];
                    if (!vec) continue;
                    const normalized = normalizeVector(vec);
                    resolvedVectors[idx] = normalized;
                    if (options.cache) {
                        const cacheKey = `${options.embedder.id}:${hashChunkText(rawChunks[idx]!.content)}`;
                        await options.cache.set(cacheKey, normalized);
                    }
                }
            }

            if (options.cache?.flush) {
                await options.cache.flush();
            }

            const nextChunks: SerializedSemanticChunk[] = [];
            const nextVectors: Float32Array[] = [];
            for (let i = 0; i < rawChunks.length; i++) {
                const chunk = rawChunks[i]!;
                const vec = resolvedVectors[i];
                if (!vec || vec.length === 0) continue;
                dimensions = vec.length;
                nextChunks.push({
                    id: chunk.id,
                    docId: chunk.docId,
                    url: chunk.url,
                    title: chunk.title,
                    ...(chunk.headingId !== undefined
                        ? { headingId: chunk.headingId }
                        : {}),
                    ...(chunk.heading !== undefined
                        ? { heading: chunk.heading }
                        : {}),
                    snippet: makeChunkSnippet(chunk),
                    ...(chunk.locale !== undefined
                        ? { locale: chunk.locale }
                        : {}),
                    ...(chunk.tag !== undefined ? { tag: chunk.tag } : {}),
                });
                nextVectors.push(vec);
            }

            chunks = nextChunks;
            vectors = nextVectors;
        },

        async search(query: SearchQuery): Promise<readonly SearchHit[]> {
            const term = query.query.trim();
            if (!term || chunks.length === 0 || vectors.length === 0) {
                return [];
            }

            const [rawQueryVec] = await options.embedder.embed([term], {
                kind: "query",
            });
            if (!rawQueryVec || rawQueryVec.length === 0) return [];
            const queryVec = normalizeVector(rawQueryVec);

            const limit = query.limit ?? 10;
            const bestByDoc = new Map<
                string,
                {
                    readonly chunk: SerializedSemanticChunk;
                    readonly score: number;
                }
            >();

            for (let i = 0; i < chunks.length; i++) {
                const chunk = chunks[i]!;
                if (
                    query.locale !== undefined &&
                    chunk.locale !== undefined &&
                    chunk.locale !== query.locale
                ) {
                    continue;
                }
                if (query.tag !== undefined && chunk.tag !== query.tag) {
                    continue;
                }

                const vec = vectors[i];
                if (!vec) continue;
                const score = dotProduct(queryVec, vec);
                if (score < minScore) continue;

                const existing = bestByDoc.get(chunk.docId);
                if (!existing || score > existing.score) {
                    bestByDoc.set(chunk.docId, { chunk, score });
                }
            }

            const ranked = [...bestByDoc.values()]
                .sort((a, b) => b.score - a.score)
                .slice(0, limit);

            return ranked.map(({ chunk, score }) => ({
                id: chunk.id,
                url: chunk.url,
                type: chunk.headingId
                    ? ("heading" as const)
                    : ("page" as const),
                title: chunk.title,
                content: chunk.heading
                    ? `${chunk.heading} — ${chunk.snippet}`
                    : chunk.snippet,
                score,
                ...(chunk.heading !== undefined
                    ? { breadcrumbs: [chunk.heading] }
                    : {}),
            }));
        },

        serialize(): SemanticSearchIndexData {
            const packed = packVectors(vectors, dimensions, quantization);
            return {
                version: 1,
                model: options.embedder.id,
                dimensions,
                quantization,
                chunks,
                vectors: packed.vectors,
                ...(packed.scales !== undefined
                    ? { scales: packed.scales }
                    : {}),
            };
        },

        deserialize(data: SemanticSearchIndexData): void {
            if (!data || data.version !== 1) {
                chunks = [];
                vectors = [];
                dimensions = 0;
                return;
            }
            chunks = [...(data.chunks ?? [])];
            dimensions = data.dimensions ?? 0;
            vectors = unpackVectors(data);
        },
    };
}
