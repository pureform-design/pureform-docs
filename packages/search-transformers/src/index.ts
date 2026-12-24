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
    /**
     * Offload browser inference to a dedicated Web Worker when `Worker` is available
     * (defaults to `true` in browsers, automatically falls back to main thread on Node/Bun or error).
     */
    readonly useWorker?: boolean | undefined;
    /** Optional custom Web Worker factory for testing or custom bundler setups. */
    readonly createWorker?: (() => Worker) | undefined;
    /** Optional module loader override for testing or custom bundling (disables worker mode). */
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

    const workerConfig = {
        model,
        dtype,
        ...(options.device !== undefined ? { device: options.device } : {}),
        pooling,
        normalize,
        queryPrefix,
        documentPrefix,
        ...(options.cacheDir !== undefined
            ? { cacheDir: options.cacheDir }
            : {}),
        ...(options.localFilesOnly !== undefined
            ? { localFilesOnly: options.localFilesOnly }
            : {}),
    };

    const shouldUseWorker =
        options.loadModule === undefined &&
        options.useWorker !== false &&
        (options.createWorker !== undefined || typeof Worker !== "undefined");

    let ready = false;
    let workerFailed = false;
    let worker: Worker | undefined;
    let nextMessageId = 1;
    const pending = new Map<
        number,
        {
            readonly resolve: (value: unknown) => void;
            readonly reject: (reason?: unknown) => void;
        }
    >();

    const getWorker = (): Worker | undefined => {
        if (!shouldUseWorker || workerFailed) return undefined;
        if (worker) return worker;

        try {
            const instance = options.createWorker
                ? options.createWorker()
                : new Worker(new URL("./worker.ts", import.meta.url), {
                      type: "module",
                  });

            instance.addEventListener("message", (event: MessageEvent) => {
                const msg = event.data as
                    | {
                          readonly type: "progress";
                          readonly info: TransformersProgressInfo;
                      }
                    | {
                          readonly id: number;
                          readonly type: "preload-result";
                          readonly ok: true;
                      }
                    | {
                          readonly id: number;
                          readonly type: "embed-result";
                          readonly ok: true;
                          readonly vectors: readonly Float32Array[];
                      }
                    | {
                          readonly id: number;
                          readonly type: "error";
                          readonly ok: false;
                          readonly message: string;
                      }
                    | undefined;

                if (!msg) return;
                if (msg.type === "progress") {
                    options.onProgress?.(msg.info);
                    return;
                }

                const entry = pending.get(msg.id);
                if (!entry) return;
                pending.delete(msg.id);

                if (msg.ok) {
                    ready = true;
                    entry.resolve(
                        msg.type === "embed-result" ? msg.vectors : undefined,
                    );
                } else {
                    entry.reject(new Error(msg.message));
                }
            });

            instance.addEventListener("error", (event: ErrorEvent) => {
                workerFailed = true;
                worker = undefined;
                const err = new Error(
                    event.message || "Transformers search worker failed",
                );
                for (const entry of pending.values()) {
                    entry.reject(err);
                }
                pending.clear();
            });

            worker = instance;
            return worker;
        } catch {
            workerFailed = true;
            worker = undefined;
            return undefined;
        }
    };

    const callWorker = <TResult>(
        activeWorker: Worker,
        payload: Record<string, unknown>,
    ): Promise<TResult> => {
        const id = nextMessageId++;
        return new Promise<TResult>((resolve, reject) => {
            pending.set(id, {
                resolve: resolve as (value: unknown) => void,
                reject,
            });
            activeWorker.postMessage({ ...payload, id });
        });
    };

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
            const activeWorker = getWorker();
            if (activeWorker) {
                try {
                    await callWorker<void>(activeWorker, {
                        type: "preload",
                        config: workerConfig,
                    });
                    return;
                } catch {
                    workerFailed = true;
                    worker = undefined;
                }
            }
            await loadPipeline();
        },
        async embed(
            texts: readonly string[],
            embedOptions?: SearchEmbedOptions,
        ): Promise<readonly Float32Array[]> {
            if (texts.length === 0) return [];
            const activeWorker = getWorker();
            if (activeWorker) {
                try {
                    return await callWorker<readonly Float32Array[]>(
                        activeWorker,
                        {
                            type: "embed",
                            config: workerConfig,
                            texts: [...texts],
                            ...(embedOptions?.kind !== undefined
                                ? { kind: embedOptions.kind }
                                : {}),
                        },
                    );
                } catch {
                    workerFailed = true;
                    worker = undefined;
                }
            }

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
