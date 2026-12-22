import {
    normalizeUrl,
    type AskAiCitation,
    type AskAiClient,
    type AskAiClientStatus,
    type AskAiModelOption,
    type SearchClient,
} from "@pureform-docs/core";

export const DEFAULT_WEBLLM_MODEL_ID = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";

/**
 * Curated lightweight WebLLM models suitable for fast in-browser docs Q&A on
 * common consumer hardware. In default mode, FP16 models are preferred and
 * automatically replaced with their supported FP32 counterparts when the active
 * WebGPU adapter lacks `shader-f16`. Pass a custom `models` array to
 * `createWebLlmAskAiClient` to render your exact list (disabling entries whose
 * `requiredFeatures` are unavailable).
 */
export const DEFAULT_WEBLLM_MODELS: readonly AskAiModelOption[] = [
    {
        id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
        label: "Qwen 2.5 0.5B",
        description: "Fastest default with a compact download.",
        downloadSize: "~380 MB",
        requiredFeatures: ["shader-f16"],
    },
    {
        id: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        label: "SmolLM2 360M",
        description: "Ultra-lightweight model for low-memory devices.",
        downloadSize: "~250 MB",
        requiredFeatures: ["shader-f16"],
    },
    {
        id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        label: "Llama 3.2 1B",
        description: "Compact 1B model with balanced speed and quality.",
        downloadSize: "~700 MB",
        requiredFeatures: ["shader-f16"],
    },
    {
        id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        label: "Qwen 2.5 1.5B",
        description: "Higher quality for documentation Q&A and code.",
        downloadSize: "~1.0 GB",
        requiredFeatures: ["shader-f16"],
    },
];

const DEFAULT_WEBLLM_FALLBACKS: Readonly<Record<string, AskAiModelOption>> = {
    "Qwen2.5-0.5B-Instruct-q4f16_1-MLC": {
        id: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
        label: "Qwen 2.5 0.5B",
        description: "Fastest default with a compact download.",
        downloadSize: "~380 MB",
        requiredFeatures: [],
    },
    "SmolLM2-360M-Instruct-q4f16_1-MLC": {
        id: "SmolLM2-360M-Instruct-q4f32_1-MLC",
        label: "SmolLM2 360M",
        description: "Ultra-lightweight model for low-memory devices.",
        downloadSize: "~250 MB",
        requiredFeatures: [],
    },
    "Llama-3.2-1B-Instruct-q4f16_1-MLC": {
        id: "Llama-3.2-1B-Instruct-q4f32_1-MLC",
        label: "Llama 3.2 1B",
        description: "Compact 1B model with balanced speed and quality.",
        downloadSize: "~700 MB",
        requiredFeatures: [],
    },
    "Qwen2.5-1.5B-Instruct-q4f16_1-MLC": {
        id: "Qwen2.5-1.5B-Instruct-q4f32_1-MLC",
        label: "Qwen 2.5 1.5B",
        description: "Higher quality for documentation Q&A and code.",
        downloadSize: "~1.0 GB",
        requiredFeatures: [],
    },
};

export interface WebLlmInitProgressReport {
    readonly progress: number;
    readonly text: string;
    readonly timeElapsed?: number | undefined;
}

export interface WebLlmChatChunk {
    readonly choices?:
        | readonly {
              readonly delta?: { readonly content?: string | null | undefined };
          }[]
        | undefined;
}

export interface WebLlmChatCompletionRequest {
    readonly messages: readonly {
        readonly role: "system" | "user" | "assistant";
        readonly content: string;
    }[];
    readonly stream: true;
    readonly temperature?: number | undefined;
    readonly top_p?: number | undefined;
    readonly max_tokens?: number | undefined;
}

export interface WebLlmEngineLike {
    reload(modelId: string): Promise<void>;
    unload?(): Promise<void>;
    interruptGenerate?(): void;
    setInitProgressCallback?(
        callback: (report: WebLlmInitProgressReport) => void,
    ): void;
    readonly chat: {
        readonly completions: {
            create(
                request: WebLlmChatCompletionRequest,
            ): Promise<AsyncIterable<WebLlmChatChunk>>;
        };
    };
}

export interface WebLlmAppConfigLike {
    readonly model_list?: readonly { readonly model_id: string }[] | undefined;
}

export interface WebLlmModuleLike {
    CreateMLCEngine(
        modelId: string,
        engineConfig?: {
            readonly initProgressCallback?:
                | ((report: WebLlmInitProgressReport) => void)
                | undefined;
            readonly appConfig?: unknown;
        },
    ): Promise<WebLlmEngineLike>;
    hasModelInCache?(modelId: string, appConfig?: unknown): Promise<boolean>;
    readonly prebuiltAppConfig?: WebLlmAppConfigLike | undefined;
}

export interface WebLlmAskAiClientOptions {
    /**
     * Selectable WebLLM models shown in the AI drawer.
     * Defaults to `DEFAULT_WEBLLM_MODELS` (lightweight models only).
     */
    readonly models?: readonly AskAiModelOption[] | undefined;
    /**
     * Default model ID selected initially.
     * Defaults to `"Qwen2.5-0.5B-Instruct-q4f16_1-MLC"` when present in `models`,
     * otherwise the first entry in `models`.
     */
    readonly defaultModel?: string | undefined;
    /** Static or remote `SearchClient` used to retrieve relevant docs pages in the browser. */
    readonly searchClient?: SearchClient | undefined;
    /** Optional resolver returning raw markdown for a matched page URL. */
    readonly getPageMarkdown?:
        | ((url: string) => Promise<string | undefined> | string | undefined)
        | undefined;
    /** Site title injected into the grounding system prompt. */
    readonly siteTitle?: string | undefined;
    /** Additional instructions appended to the system prompt. */
    readonly systemPrompt?: string | undefined;
    /** Maximum number of documentation pages included in context (default `4`). */
    readonly maxContextPages?: number | undefined;
    /** Maximum total characters of documentation context (default `4000`). */
    readonly maxContextChars?: number | undefined;
    /** Sampling temperature override. */
    readonly temperature?: number | undefined;
    /** Nucleus sampling `top_p` override. */
    readonly topP?: number | undefined;
    /** Maximum output tokens per reply. */
    readonly maxTokens?: number | undefined;
    /** Optional label displayed in the AI drawer badge (defaults to `"WebLLM"`). */
    readonly label?: string | undefined;
    /** Optional custom WebLLM `AppConfig` passed to `CreateMLCEngine` and `hasModelInCache`. */
    readonly appConfig?: unknown;
    /** Optional `@mlc-ai/web-llm` dynamic loader override (useful for tests or custom bundles). */
    readonly loadModule?: (() => Promise<WebLlmModuleLike>) | undefined;
    /** Optional WebGPU feature detection override (useful for tests). */
    readonly checkWebGpu?: (() => boolean | Promise<boolean>) | undefined;
    /** Optional WebGPU `shader-f16` feature detection override (useful for tests). */
    readonly checkShaderF16?: (() => boolean | Promise<boolean>) | undefined;
    /** Optional WebGPU adapter feature list override (useful for tests). */
    readonly checkFeatures?:
        | (() => Iterable<string> | Promise<Iterable<string>>)
        | undefined;
}

interface GpuAdapterLike {
    readonly features?:
        | (Iterable<string> & { has(feature: string): boolean })
        | undefined;
}

interface NavigatorGpuLike {
    requestAdapter?(): Promise<GpuAdapterLike | null | undefined>;
}

/**
 * Returns `true` when the current browser runtime exposes WebGPU (`navigator.gpu`).
 */
export function isWebGpuAvailable(): boolean {
    return (
        typeof navigator !== "undefined" &&
        "gpu" in navigator &&
        Boolean((navigator as Navigator & { readonly gpu?: unknown }).gpu)
    );
}

/**
 * Async system-requirements check verifying that WebGPU is exposed AND a GPU
 * adapter can actually be acquired (`navigator.gpu.requestAdapter()`).
 */
export async function isWebGpuSupported(): Promise<boolean> {
    if (!isWebGpuAvailable()) return false;
    const gpu = (navigator as Navigator & { readonly gpu?: NavigatorGpuLike })
        .gpu;
    if (!gpu) return false;
    if (typeof gpu.requestAdapter !== "function") return true;
    try {
        return Boolean(await gpu.requestAdapter());
    } catch {
        return false;
    }
}

/**
 * Returns the set of WebGPU feature names exposed by the active GPU adapter
 * (e.g. `"shader-f16"`). Returns an empty set when WebGPU is unavailable.
 */
export async function getWebGpuAdapterFeatures(): Promise<ReadonlySet<string>> {
    if (!isWebGpuAvailable()) return new Set();
    const gpu = (navigator as Navigator & { readonly gpu?: NavigatorGpuLike })
        .gpu;
    if (!gpu || typeof gpu.requestAdapter !== "function") return new Set();
    try {
        const adapter = await gpu.requestAdapter();
        return adapter?.features ? new Set(adapter.features) : new Set();
    } catch {
        return new Set();
    }
}

/**
 * Checks whether the active WebGPU adapter supports the `shader-f16` extension
 * required by `q*f16_*-MLC` models (`enable f16;` in WGSL).
 */
export async function isWebGpuShaderF16Supported(): Promise<boolean> {
    const features = await getWebGpuAdapterFeatures();
    return features.has("shader-f16");
}

const F16_MODEL_PATTERN = /(-q\d+)f16(_\d+-MLC)$/;

/**
 * Maps a `q*f16_*-MLC` model ID to its `q*f32_*-MLC` fallback when the current
 * WebGPU adapter does not support `shader-f16`.
 */
export function resolveWebLlmModelId(
    modelId: string,
    supportsShaderF16: boolean,
    appConfig?: WebLlmAppConfigLike,
): string {
    if (supportsShaderF16 || !F16_MODEL_PATTERN.test(modelId)) {
        return modelId;
    }
    const f32Candidate = modelId.replace(F16_MODEL_PATTERN, "$1f32$2");
    if (
        appConfig?.model_list &&
        !appConfig.model_list.some((entry) => entry.model_id === f32Candidate)
    ) {
        return modelId;
    }
    return f32Candidate;
}

function createAbortError(): Error {
    const error = new Error("Model download aborted.");
    error.name = "AbortError";
    return error;
}

const DISPOSED_ENGINE_ERROR_PATTERN =
    /already been disposed|device\s*was\s*lost|DeviceLostError|Model not loaded/i;

function isDisposedEngineError(error: unknown): boolean {
    if (!error) return false;
    const message =
        error instanceof Error
            ? `${error.name}: ${error.message}`
            : typeof error === "string"
              ? error
              : "";
    return DISPOSED_ENGINE_ERROR_PATTERN.test(message);
}

/**
 * Create a client-side `AskAiClient` powered by `@mlc-ai/web-llm` (WebGPU),
 * with lazy module loading, cached-weight detection, progress reporting, and
 * configurable lightweight model selection.
 */
export function createWebLlmAskAiClient(
    options: WebLlmAskAiClientOptions = {},
): AskAiClient {
    const isCustomModels = Boolean(options.models && options.models.length > 0);
    const models = isCustomModels ? options.models! : DEFAULT_WEBLLM_MODELS;

    const initialModelId =
        options.defaultModel &&
        models.some((model) => model.id === options.defaultModel)
            ? options.defaultModel
            : models.some((model) => model.id === DEFAULT_WEBLLM_MODEL_ID)
              ? DEFAULT_WEBLLM_MODEL_ID
              : models[0]!.id;

    const maxContextPages = options.maxContextPages ?? 4;
    const maxContextChars = options.maxContextChars ?? 4_000;
    const hasWebGpu = options.checkWebGpu ?? isWebGpuSupported;

    let selectedModelId = initialModelId;
    let loadedModelId: string | undefined;
    let engine: WebLlmEngineLike | undefined;
    let inFlightLoad:
        | {
              readonly modelId: string;
              readonly promise: Promise<WebLlmEngineLike>;
          }
        | undefined;
    let modulePromise: Promise<WebLlmModuleLike> | undefined;
    let featuresPromise: Promise<ReadonlySet<string>> | undefined;

    const resetEngine = async (): Promise<void> => {
        const current = engine;
        engine = undefined;
        loadedModelId = undefined;
        if (current) {
            try {
                await current.unload?.();
            } catch {
                // Ignore cleanup errors on an already-disposed engine.
            }
        }
    };

    const getAdapterFeatures = (): Promise<ReadonlySet<string>> => {
        if (!featuresPromise) {
            featuresPromise = (async () => {
                if (options.checkFeatures) {
                    return new Set(await options.checkFeatures());
                }
                if (options.checkShaderF16) {
                    const f16 = await options.checkShaderF16();
                    return f16 ? new Set(["shader-f16"]) : new Set();
                }
                if (options.checkWebGpu && !isWebGpuAvailable()) {
                    return new Set(["shader-f16"]);
                }
                return getWebGpuAdapterFeatures();
            })();
        }
        return featuresPromise;
    };

    const resolveModels = async (): Promise<readonly AskAiModelOption[]> => {
        const features = await getAdapterFeatures();
        const replacements = new Map<string, string>();
        const resolved = models.map((model): AskAiModelOption => {
            const required = model.requiredFeatures ?? [];
            const missing = required.filter(
                (feature) => !features.has(feature),
            );
            if (missing.length === 0) {
                return model;
            }
            if (!isCustomModels) {
                const fallback = DEFAULT_WEBLLM_FALLBACKS[model.id];
                if (fallback) {
                    const fallbackMissing = (
                        fallback.requiredFeatures ?? []
                    ).filter((feature) => !features.has(feature));
                    if (fallbackMissing.length === 0) {
                        replacements.set(model.id, fallback.id);
                        return fallback;
                    }
                }
            }
            return {
                ...model,
                disabled: true,
                disabledReason:
                    model.disabledReason ??
                    `Requires WebGPU ${missing.join(", ")}`,
            };
        });

        const replacedSelected = replacements.get(selectedModelId);
        if (replacedSelected) {
            selectedModelId = replacedSelected;
        }

        const current = resolved.find((model) => model.id === selectedModelId);
        if (!current || current.disabled) {
            const firstEnabled = resolved.find((model) => !model.disabled);
            if (firstEnabled) {
                selectedModelId = firstEnabled.id;
            }
        }

        return resolved;
    };

    const getActiveModel = (
        list: readonly AskAiModelOption[] = models,
    ): AskAiModelOption | undefined =>
        list.find((model) => model.id === selectedModelId);

    const loadWebLlm = (): Promise<WebLlmModuleLike> => {
        if (!modulePromise) {
            modulePromise = options.loadModule
                ? options.loadModule()
                : (import("@mlc-ai/web-llm") as Promise<WebLlmModuleLike>);
        }
        return modulePromise;
    };

    const getStatus = async (): Promise<AskAiClientStatus> => {
        if (!(await hasWebGpu())) {
            return {
                state: "unavailable",
                reason: "WebGPU is required for local WebLLM inference and is not available in this browser.",
            };
        }

        const resolvedModels = await resolveModels();
        const active = getActiveModel(resolvedModels);
        if (active?.disabled) {
            return {
                state: "unavailable",
                reason:
                    active.disabledReason ??
                    `Model "${active.label}" is not supported by this browser's WebGPU adapter.`,
            };
        }

        const runtimeModelId = selectedModelId;
        if (engine && loadedModelId === runtimeModelId) {
            return { state: "ready" };
        }

        let webllm: WebLlmModuleLike | undefined;
        try {
            webllm = await loadWebLlm();
        } catch {
            // Fall through if module cannot load yet.
        }

        try {
            if (webllm && typeof webllm.hasModelInCache === "function") {
                const cached = await webllm.hasModelInCache(
                    runtimeModelId,
                    options.appConfig,
                );
                if (cached) {
                    return {
                        state: "ready",
                        detail: "Model weights cached locally.",
                    };
                }
            }
        } catch {
            // Fall through to needs-download if cache check cannot run yet.
        }

        return {
            state: "needs-download",
            ...(active?.downloadSize
                ? { downloadSize: active.downloadSize }
                : {}),
            detail: `Download ${active?.label ?? selectedModelId} to run AI locally in your browser via WebGPU. Weights are cached for future visits.`,
        };
    };

    const ensureEngine = async (prepareOptions?: {
        readonly signal?: AbortSignal | undefined;
        readonly onProgress?: ((status: AskAiClientStatus) => void) | undefined;
    }): Promise<WebLlmEngineLike> => {
        if (!(await hasWebGpu())) {
            throw new Error(
                "WebGPU is required for local WebLLM inference and is not available in this browser.",
            );
        }

        if (prepareOptions?.signal?.aborted) {
            throw createAbortError();
        }

        const resolvedModels = await resolveModels();
        const active = getActiveModel(resolvedModels);
        if (active?.disabled) {
            throw new Error(
                active.disabledReason ??
                    `Model "${active.label}" is not supported by this browser's WebGPU adapter.`,
            );
        }

        const targetModelId = selectedModelId;
        if (engine && loadedModelId === targetModelId) {
            return engine;
        }

        if (inFlightLoad) {
            if (inFlightLoad.modelId === targetModelId) {
                return inFlightLoad.promise;
            }
            try {
                await inFlightLoad.promise;
            } catch {
                // Prior load failed or was aborted; proceed with the new target.
            }
            if (prepareOptions?.signal?.aborted) {
                throw createAbortError();
            }
            if (engine && loadedModelId === targetModelId) {
                return engine;
            }
        }

        const loadPromise = (async (): Promise<WebLlmEngineLike> => {
            const webllm = await loadWebLlm();

            if (prepareOptions?.signal?.aborted) {
                throw createAbortError();
            }

            const onProgressReport = (report: WebLlmInitProgressReport) => {
                if (prepareOptions?.signal?.aborted) return;
                prepareOptions?.onProgress?.({
                    state: "downloading",
                    progress:
                        typeof report.progress === "number"
                            ? Math.min(1, Math.max(0, report.progress))
                            : undefined,
                    detail:
                        report.text ||
                        `Loading ${active?.label ?? targetModelId}...`,
                });
            };

            prepareOptions?.onProgress?.({
                state: "downloading",
                progress: 0,
                detail: `Loading ${active?.label ?? targetModelId}...`,
            });

            let nextEngine: WebLlmEngineLike;
            try {
                if (engine) {
                    engine.setInitProgressCallback?.(onProgressReport);
                    await engine.reload(targetModelId);
                    nextEngine = engine;
                } else {
                    nextEngine = await webllm.CreateMLCEngine(targetModelId, {
                        initProgressCallback: onProgressReport,
                        ...(options.appConfig !== undefined
                            ? { appConfig: options.appConfig }
                            : {}),
                    });
                    engine = nextEngine;
                }
            } catch (error) {
                await resetEngine();
                throw error;
            }

            if (prepareOptions?.signal?.aborted) {
                await resetEngine();
                throw createAbortError();
            }

            loadedModelId = targetModelId;
            return nextEngine;
        })();

        inFlightLoad = { modelId: targetModelId, promise: loadPromise };
        try {
            return await loadPromise;
        } finally {
            if (inFlightLoad?.promise === loadPromise) {
                inFlightLoad = undefined;
            }
        }
    };

    return {
        metadata: {
            runtime: "client",
            label: options.label ?? "WebLLM",
            ...(getActiveModel()?.downloadSize
                ? { downloadSize: getActiveModel()!.downloadSize }
                : {}),
        },
        models,
        getModels: resolveModels,
        getSelectedModel() {
            return selectedModelId;
        },
        async selectModel(modelId: string) {
            const resolved = await resolveModels();
            const target = resolved.find((model) => model.id === modelId);
            if (!target) {
                throw new Error(
                    `Model "${modelId}" is not in the configured WebLLM model list.`,
                );
            }
            if (target.disabled) {
                throw new Error(
                    target.disabledReason ??
                        `Model "${target.label}" is not supported by this browser's WebGPU adapter.`,
                );
            }
            selectedModelId = modelId;
            return getStatus();
        },
        isSupported() {
            return hasWebGpu();
        },
        getStatus,
        async prepare(prepareOptions) {
            if (!(await hasWebGpu())) {
                return {
                    state: "unavailable",
                    reason: "WebGPU is required for local WebLLM inference and is not available in this browser.",
                };
            }
            await ensureEngine(prepareOptions);
            return { state: "ready" };
        },
        async ask(request, callOptions) {
            const activeEngine = await ensureEngine({
                signal: callOptions?.signal,
            });

            const latestUserMessage = [...request.messages]
                .reverse()
                .find((message) => message.role === "user");
            const query = latestUserMessage?.content.trim() ?? "";

            const citations: AskAiCitation[] = [];
            const contextBlocks: string[] = [];
            let usedChars = 0;

            if (options.searchClient && query) {
                const hits = await options.searchClient.search({
                    query,
                    limit: maxContextPages * 2,
                    ...(request.locale ? { locale: request.locale } : {}),
                });

                const seen = new Set<string>();
                for (const hit of hits) {
                    const cleanUrl = normalizeUrl(hit.url);
                    if (seen.has(cleanUrl)) continue;
                    seen.add(cleanUrl);

                    citations.push({
                        title: hit.title,
                        url: cleanUrl,
                        ...(hit.breadcrumbs?.at(-1)
                            ? { heading: hit.breadcrumbs.at(-1) }
                            : {}),
                    });

                    let body = options.getPageMarkdown
                        ? await options.getPageMarkdown(cleanUrl)
                        : undefined;
                    if (!body) {
                        body = hit.content;
                    }

                    const remaining = maxContextChars - usedChars;
                    if (remaining > 0 && body) {
                        const excerpt =
                            body.length > remaining
                                ? `${body.slice(0, remaining)}…`
                                : body;
                        contextBlocks.push(
                            `### ${hit.title} (${cleanUrl})\n${excerpt}`,
                        );
                        usedChars += excerpt.length;
                    }

                    if (citations.length >= maxContextPages) break;
                }
            }

            callOptions?.onEvent?.({ type: "citations", citations });

            const siteLabel = options.siteTitle ?? "this documentation";
            const systemParts = [
                `You are a helpful documentation assistant for ${siteLabel}.`,
                "Answer concisely using the documentation excerpts below. Cite page paths when relevant, and say if the answer is not in the provided docs.",
                options.systemPrompt,
                contextBlocks.length > 0
                    ? `Documentation context:\n\n${contextBlocks.join("\n\n---\n\n")}`
                    : undefined,
            ].filter((part): part is string => Boolean(part));

            const messages = [
                { role: "system" as const, content: systemParts.join("\n\n") },
                ...request.messages.map((message) => ({
                    role: message.role,
                    content: message.content,
                })),
            ];

            const runCompletion = async (
                currentEngine: WebLlmEngineLike,
            ): Promise<string> => {
                const onAbort = () => {
                    currentEngine.interruptGenerate?.();
                };
                callOptions?.signal?.addEventListener("abort", onAbort, {
                    once: true,
                });

                let text = "";
                try {
                    const stream = await currentEngine.chat.completions.create({
                        messages,
                        stream: true,
                        ...(options.temperature !== undefined
                            ? { temperature: options.temperature }
                            : {}),
                        ...(options.topP !== undefined
                            ? { top_p: options.topP }
                            : {}),
                        ...(options.maxTokens !== undefined
                            ? { max_tokens: options.maxTokens }
                            : {}),
                    });

                    for await (const chunk of stream) {
                        if (callOptions?.signal?.aborted) break;
                        const delta = chunk.choices?.[0]?.delta?.content;
                        if (!delta) continue;
                        text += delta;
                        callOptions?.onEvent?.({ type: "text", delta });
                    }

                    return text;
                } catch (error) {
                    if (isDisposedEngineError(error)) {
                        await resetEngine();
                    }
                    throw Object.assign(
                        error instanceof Error
                            ? error
                            : new Error(String(error)),
                        { __emittedText: text.length > 0 },
                    );
                } finally {
                    callOptions?.signal?.removeEventListener("abort", onAbort);
                }
            };

            let text: string;
            try {
                text = await runCompletion(activeEngine);
            } catch (error) {
                const emittedText = Boolean(
                    (error as { readonly __emittedText?: boolean } | null)
                        ?.__emittedText,
                );
                if (
                    !emittedText &&
                    !callOptions?.signal?.aborted &&
                    isDisposedEngineError(error)
                ) {
                    const freshEngine = await ensureEngine({
                        signal: callOptions?.signal,
                    });
                    text = await runCompletion(freshEngine);
                } else {
                    throw error;
                }
            }

            callOptions?.onEvent?.({ type: "done" });
            return { text, citations };
        },
    };
}
