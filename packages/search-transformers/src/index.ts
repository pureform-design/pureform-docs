import {
    createHybridSearchEngine,
    normalizeVector,
    type BuiltinSearchIndexData,
    type HybridSearchEngineOptions,
    type HybridSearchIndexData,
    type SearchEmbedder,
    type SearchEmbedOptions,
    type SearchEngine,
    type SemanticSearchIndexData,
} from "@pureform-docs/core";

export const DEFAULT_TRANSFORMERS_EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";

export interface TransformersProgressInfo {
    readonly status?: string | undefined;
    readonly name?: string | undefined;
    readonly file?: string | undefined;
    readonly progress?: number | undefined;
    readonly loaded?: number | undefined;
    readonly total?: number | undefined;
}

export interface TransformersTensorLike {
    readonly data: Float32Array | ArrayLike<number>;
    readonly dims?: readonly number[] | undefined;
}

export type FeatureExtractionPipelineLike = (
    texts: string | readonly string[],
    options?: {
        readonly pooling?: "mean" | "cls" | "none" | undefined;
        readonly normalize?: boolean | undefined;
    },
) => Promise<TransformersTensorLike>;

export interface TransformersModuleLike {
    readonly env?: {
        cacheDir?: string;
        allowLocalModels?: boolean;
        allowRemoteModels?: boolean;
    };
    readonly pipeline: (
        task: "feature-extraction",
        model: string,
        options?: Record<string, unknown>,
    ) => Promise<FeatureExtractionPipelineLike>;
}

export interface TransformersEmbedderOptions {
    /** Hugging Face model ID (defaults to `"Xenova/all-MiniLM-L6-v2"`). */
    readonly model?: string | undefined;
    /** Model quantization precision (defaults to `"q8"`). */
    readonly dtype?: "fp32" | "fp16" | "q8" | "q4" | "auto" | undefined;
    /** Preferred execution device (`"webgpu"`, `"wasm"`, `"cpu"`, or `"auto"`). */
    readonly device?: "webgpu" | "wasm" | "cpu" | "auto" | undefined;
    /** Pooling strategy passed to `feature-extraction` (defaults to `"mean"`). */
    readonly pooling?: "mean" | "cls" | undefined;
    /** Whether to L2-normalize output vectors (defaults to `true`). */
    readonly normalize?: boolean | undefined;
    /** Optional prefix prepended to queries (e.g. `"query: "` for E5 models). */
    readonly queryPrefix?: string | undefined;
    /** Optional prefix prepended to document chunks (e.g. `"passage: "` for E5 models). */
    readonly documentPrefix?: string | undefined;
    /** Optional model cache directory (Node/Bun environments). */
    readonly cacheDir?: string | undefined;
    /** Set `true` to prevent network downloads and use cached/local models only. */
    readonly localFilesOnly?: boolean | undefined;
    /** Optional progress callback fired while downloading/initializing the model. */
    readonly onProgress?:
        | ((info: TransformersProgressInfo) => void)
        | undefined;
    /** Optional module loader override for testing or custom bundling. */
    readonly loadModule?: () => Promise<TransformersModuleLike>;
}

function splitTensorRows(
    tensor: TransformersTensorLike,
    count: number,
): readonly Float32Array[] {
    const dims = tensor.dims;
    const flat =
        tensor.data instanceof Float32Array
            ? tensor.data
            : Float32Array.from(tensor.data);

    if (count <= 0) return [];
    const width =
        dims && dims.length >= 2
            ? (dims[dims.length - 1] ?? Math.floor(flat.length / count))
            : Math.floor(flat.length / count);

    if (width <= 0) return [];

    const rows: Float32Array[] = [];
    for (let i = 0; i < count; i++) {
        rows.push(normalizeVector(flat.subarray(i * width, (i + 1) * width)));
    }
    return rows;
}

/**
 * Create a local `SearchEmbedder` backed by `@huggingface/transformers`.
 * Works in Node/Bun (build-time indexing) and browsers (WASM/WebGPU query embedding)
 * with lazy initialization so initial page loads stay unaffected.
 */
export function createTransformersEmbedder(
    options: TransformersEmbedderOptions = {},
): SearchEmbedder {
    const model = options.model ?? DEFAULT_TRANSFORMERS_EMBEDDING_MODEL;
    const dtype = options.dtype ?? "q8";
    const pooling = options.pooling ?? "mean";
    const normalize = options.normalize ?? true;
    const queryPrefix = options.queryPrefix ?? "";
    const documentPrefix = options.documentPrefix ?? "";

    let ready = false;
    let pipelinePromise: Promise<FeatureExtractionPipelineLike> | undefined;

    const loadPipeline = async (): Promise<FeatureExtractionPipelineLike> => {
        if (!pipelinePromise) {
            pipelinePromise = (async () => {
                const mod: TransformersModuleLike = options.loadModule
                    ? await options.loadModule()
                    : ((await import("@huggingface/transformers")) as unknown as TransformersModuleLike);

                if (mod.env && options.cacheDir !== undefined) {
                    mod.env.cacheDir = options.cacheDir;
                }

                const pipelineOpts: Record<string, unknown> = {
                    dtype,
                    ...(options.device !== undefined &&
                    options.device !== "auto"
                        ? { device: options.device }
                        : {}),
                    ...(options.localFilesOnly !== undefined
                        ? { local_files_only: options.localFilesOnly }
                        : {}),
                    ...(options.onProgress !== undefined
                        ? { progress_callback: options.onProgress }
                        : {}),
                };

                const extractor = await mod.pipeline(
                    "feature-extraction",
                    model,
                    pipelineOpts,
                );
                ready = true;
                return extractor;
            })().catch((error) => {
                pipelinePromise = undefined;
                ready = false;
                throw error;
            });
        }
        return pipelinePromise;
    };

    return {
        id: `transformers:${model}:${dtype}`,
        isReady: () => ready,
        async preload(): Promise<void> {
            await loadPipeline();
        },
        async embed(
            texts: readonly string[],
            embedOptions?: SearchEmbedOptions,
        ): Promise<readonly Float32Array[]> {
            if (texts.length === 0) return [];
            const extractor = await loadPipeline();
            const prefix =
                embedOptions?.kind === "query" ? queryPrefix : documentPrefix;
            const prepared = prefix
                ? texts.map((text) => `${prefix}${text}`)
                : [...texts];

            const tensor = await extractor(prepared, {
                pooling,
                normalize,
            });
            return splitTensorRows(tensor, prepared.length);
        },
    };
}

export interface TransformersHybridSearchOptions<
    TLexical = BuiltinSearchIndexData,
> extends Omit<
    HybridSearchEngineOptions<TLexical, SemanticSearchIndexData>,
    "embedder" | "semantic"
> {
    /** Options forwarded to `createTransformersEmbedder()`. */
    readonly embedder?: TransformersEmbedderOptions | undefined;
}

/**
 * Convenience factory combining a lexical engine (defaults to builtin BM25)
 * with a local `@huggingface/transformers` semantic engine via RRF.
 */
export function createTransformersHybridSearchEngine<
    TLexical = BuiltinSearchIndexData,
>(
    options: TransformersHybridSearchOptions<TLexical> = {},
): SearchEngine<HybridSearchIndexData<TLexical, SemanticSearchIndexData>> {
    const { embedder: embedderOptions, ...hybridOptions } = options;
    const embedder = createTransformersEmbedder(embedderOptions);

    return createHybridSearchEngine<TLexical, SemanticSearchIndexData>({
        ...hybridOptions,
        embedder,
    });
}
