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
 * common consumer hardware. Pass a custom `models` array to
 * `createWebLlmAskAiClient` to restrict or expand the selectable models.
 */
export const DEFAULT_WEBLLM_MODELS: readonly AskAiModelOption[] = [
    {
        id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
        label: "Qwen 2.5 0.5B",
        description: "Fastest default with a compact download.",
        downloadSize: "~380 MB",
    },
    {
        id: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        label: "SmolLM2 360M",
        description: "Ultra-lightweight model for low-memory devices.",
        downloadSize: "~250 MB",
    },
    {
        id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        label: "Llama 3.2 1B",
        description: "Compact 1B model with balanced speed and quality.",
        downloadSize: "~700 MB",
    },
    {
        id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        label: "Qwen 2.5 1.5B",
        description: "Higher quality for documentation Q&A and code.",
        downloadSize: "~1.0 GB",
    },
];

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
    /** Maximum total characters of documentation context (default `8000`). */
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
}

interface NavigatorGpuLike {
    requestAdapter?(): Promise<unknown>;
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

function createAbortError(): Error {
    const error = new Error("Model download aborted.");
    error.name = "AbortError";
    return error;
}

/**
 * Create a client-side `AskAiClient` powered by `@mlc-ai/web-llm` (WebGPU),
 * with lazy module loading, cached-weight detection, progress reporting, and
 * configurable lightweight model selection.
 */
export function createWebLlmAskAiClient(
    options: WebLlmAskAiClientOptions = {},
): AskAiClient {
    const models =
        options.models && options.models.length > 0
            ? options.models
            : DEFAULT_WEBLLM_MODELS;

    const initialModelId =
        options.defaultModel &&
        models.some((model) => model.id === options.defaultModel)
            ? options.defaultModel
            : models.some((model) => model.id === DEFAULT_WEBLLM_MODEL_ID)
              ? DEFAULT_WEBLLM_MODEL_ID
              : models[0]!.id;

    const maxContextPages = options.maxContextPages ?? 4;
    const maxContextChars = options.maxContextChars ?? 8_000;
    const hasWebGpu = options.checkWebGpu ?? isWebGpuSupported;

    let selectedModelId = initialModelId;
    let loadedModelId: string | undefined;
    let engine: WebLlmEngineLike | undefined;
    let modulePromise: Promise<WebLlmModuleLike> | undefined;

    const getActiveModel = () =>
        models.find((model) => model.id === selectedModelId);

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

        if (engine && loadedModelId === selectedModelId) {
            return { state: "ready" };
        }

        const active = getActiveModel();
        try {
            const webllm = await loadWebLlm();
            if (typeof webllm.hasModelInCache === "function") {
                const cached = await webllm.hasModelInCache(
                    selectedModelId,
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

        if (engine && loadedModelId === selectedModelId) {
            return engine;
        }

        const targetModelId = selectedModelId;
        const active = getActiveModel();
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

        if (engine) {
            engine.setInitProgressCallback?.(onProgressReport);
            await engine.reload(targetModelId);
        } else {
            engine = await webllm.CreateMLCEngine(targetModelId, {
                initProgressCallback: onProgressReport,
                ...(options.appConfig !== undefined
                    ? { appConfig: options.appConfig }
                    : {}),
            });
        }

        if (prepareOptions?.signal?.aborted) {
            await engine.unload?.();
            loadedModelId = undefined;
            throw createAbortError();
        }

        loadedModelId = targetModelId;
        return engine;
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
        getSelectedModel() {
            return selectedModelId;
        },
        async selectModel(modelId: string) {
            if (!models.some((model) => model.id === modelId)) {
                throw new Error(
                    `Model "${modelId}" is not in the configured WebLLM model list.`,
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

            const onAbort = () => {
                activeEngine.interruptGenerate?.();
            };
            callOptions?.signal?.addEventListener("abort", onAbort, {
                once: true,
            });

            let text = "";
            try {
                const stream = await activeEngine.chat.completions.create({
                    messages: [
                        { role: "system", content: systemParts.join("\n\n") },
                        ...request.messages.map((message) => ({
                            role: message.role,
                            content: message.content,
                        })),
                    ],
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

                callOptions?.onEvent?.({ type: "done" });
                return { text, citations };
            } finally {
                callOptions?.signal?.removeEventListener("abort", onAbort);
            }
        },
    };
}
