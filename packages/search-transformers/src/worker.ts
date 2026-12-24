import { normalizeVector } from "@pureform-docs/core";

import type {
    FeatureExtractionPipelineLike,
    TransformersModuleLike,
    TransformersProgressInfo,
    TransformersTensorLike,
} from "./index.js";

export interface WorkerEmbedderConfig {
    readonly model: string;
    readonly dtype: "fp32" | "fp16" | "q8" | "q4" | "auto";
    readonly device?: "webgpu" | "wasm" | "cpu" | "auto" | undefined;
    readonly pooling: "mean" | "cls";
    readonly normalize: boolean;
    readonly queryPrefix: string;
    readonly documentPrefix: string;
    readonly cacheDir?: string | undefined;
    readonly localFilesOnly?: boolean | undefined;
}

export type WorkerRequestMessage =
    | {
          readonly id: number;
          readonly type: "preload";
          readonly config: WorkerEmbedderConfig;
      }
    | {
          readonly id: number;
          readonly type: "embed";
          readonly config: WorkerEmbedderConfig;
          readonly texts: readonly string[];
          readonly kind?: "document" | "query" | undefined;
      };

export type WorkerResponseMessage =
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
      };

interface WorkerGlobalScopeLike {
    addEventListener(
        type: "message",
        listener: (event: MessageEvent<WorkerRequestMessage>) => void,
    ): void;
    postMessage(
        message: WorkerResponseMessage,
        transfer?: Transferable[],
    ): void;
}

let pipelineKey: string | undefined;
let pipelinePromise: Promise<FeatureExtractionPipelineLike> | undefined;

function splitTensorRows(
    tensor: TransformersTensorLike,
    count: number,
): Float32Array[] {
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

function getPipeline(
    scope: WorkerGlobalScopeLike,
    config: WorkerEmbedderConfig,
): Promise<FeatureExtractionPipelineLike> {
    const key = `${config.model}:${config.dtype}:${config.device ?? "auto"}`;
    if (pipelinePromise && pipelineKey === key) {
        return pipelinePromise;
    }

    pipelineKey = key;
    pipelinePromise = (async () => {
        const mod =
            (await import("@huggingface/transformers")) as unknown as TransformersModuleLike;

        if (mod.env && config.cacheDir !== undefined) {
            mod.env.cacheDir = config.cacheDir;
        }

        const pipelineOpts: Record<string, unknown> = {
            dtype: config.dtype,
            ...(config.device !== undefined && config.device !== "auto"
                ? { device: config.device }
                : {}),
            ...(config.localFilesOnly !== undefined
                ? { local_files_only: config.localFilesOnly }
                : {}),
            progress_callback: (info: TransformersProgressInfo) => {
                scope.postMessage({ type: "progress", info });
            },
        };

        return mod.pipeline("feature-extraction", config.model, pipelineOpts);
    })().catch((error) => {
        pipelinePromise = undefined;
        pipelineKey = undefined;
        throw error;
    });

    return pipelinePromise;
}

const workerScope = globalThis as unknown as WorkerGlobalScopeLike;

if (typeof workerScope.addEventListener === "function") {
    workerScope.addEventListener("message", (event) => {
        const msg = event.data;
        if (!msg) return;

        void (async () => {
            try {
                const extractor = await getPipeline(workerScope, msg.config);

                if (msg.type === "preload") {
                    workerScope.postMessage({
                        id: msg.id,
                        type: "preload-result",
                        ok: true,
                    });
                    return;
                }

                if (msg.texts.length === 0) {
                    workerScope.postMessage({
                        id: msg.id,
                        type: "embed-result",
                        ok: true,
                        vectors: [],
                    });
                    return;
                }

                const prefix =
                    msg.kind === "query"
                        ? msg.config.queryPrefix
                        : msg.config.documentPrefix;
                const prepared = prefix
                    ? msg.texts.map((text) => `${prefix}${text}`)
                    : [...msg.texts];

                const tensor = await extractor(prepared, {
                    pooling: msg.config.pooling,
                    normalize: msg.config.normalize,
                });
                const vectors = splitTensorRows(tensor, prepared.length);
                const transferables = vectors.map((vec) => vec.buffer);

                workerScope.postMessage(
                    {
                        id: msg.id,
                        type: "embed-result",
                        ok: true,
                        vectors,
                    },
                    transferables,
                );
            } catch (error) {
                workerScope.postMessage({
                    id: msg.id,
                    type: "error",
                    ok: false,
                    message:
                        error instanceof Error ? error.message : String(error),
                });
            }
        })();
    });
}
