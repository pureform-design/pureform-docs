import type { AskAiStreamEvent, SearchClient } from "@pureform-docs/core";
import { describe, expect, it, vi } from "vitest";

import {
    createWebLlmAskAiClient,
    DEFAULT_WEBLLM_MODEL_ID,
    DEFAULT_WEBLLM_MODELS,
    type WebLlmEngineLike,
    type WebLlmModuleLike,
} from "./webllm.js";

function createFakeWebLlm(options?: {
    readonly cachedModels?: Set<string>;
    readonly replyChunks?: readonly string[];
}) {
    const cached = options?.cachedModels ?? new Set<string>();
    const replyChunks = options?.replyChunks ?? ["Use ", "bun add pureform."];
    const reload = vi.fn<(modelId: string) => Promise<void>>(
        async (modelId: string) => {
            cached.add(modelId);
        },
    );
    const interruptGenerate = vi.fn<() => void>();
    let progressCb:
        | ((report: { progress: number; text: string }) => void)
        | undefined;

    const engine: WebLlmEngineLike = {
        reload: async (modelId) => {
            progressCb?.({ progress: 0.5, text: `Reloading ${modelId}` });
            await reload(modelId);
            progressCb?.({ progress: 1, text: "Done" });
        },
        setInitProgressCallback(cb) {
            progressCb = cb;
        },
        interruptGenerate,
        chat: {
            completions: {
                create: vi.fn<
                    WebLlmEngineLike["chat"]["completions"]["create"]
                >(async () => ({
                    async *[Symbol.asyncIterator]() {
                        for (const content of replyChunks) {
                            yield { choices: [{ delta: { content } }] };
                        }
                    },
                })),
            },
        },
    };

    const CreateMLCEngine = vi.fn<WebLlmModuleLike["CreateMLCEngine"]>(
        async (
            modelId: string,
            cfg?: {
                initProgressCallback?: (report: {
                    progress: number;
                    text: string;
                }) => void;
            },
        ) => {
            cfg?.initProgressCallback?.({
                progress: 0.4,
                text: `Downloading ${modelId}`,
            });
            cached.add(modelId);
            cfg?.initProgressCallback?.({ progress: 1, text: "Ready" });
            return engine;
        },
    );

    const module: WebLlmModuleLike = {
        CreateMLCEngine,
        hasModelInCache: vi.fn<
            NonNullable<WebLlmModuleLike["hasModelInCache"]>
        >(async (modelId: string) => cached.has(modelId)),
    };

    return { module, engine, CreateMLCEngine, reload, interruptGenerate };
}

describe("createWebLlmAskAiClient", () => {
    it("defaults to Qwen2.5-0.5B-Instruct-q4f16_1-MLC and exposes lightweight models", () => {
        const client = createWebLlmAskAiClient({ checkWebGpu: () => true });
        expect(client.metadata?.runtime).toBe("client");
        expect(client.getSelectedModel?.()).toBe(DEFAULT_WEBLLM_MODEL_ID);
        expect(client.models).toEqual(DEFAULT_WEBLLM_MODELS);
    });

    it("reports unavailable when WebGPU is missing", async () => {
        const client = createWebLlmAskAiClient({ checkWebGpu: () => false });
        expect(await client.getStatus?.()).toMatchObject({
            state: "unavailable",
        });
        expect(await client.prepare?.()).toMatchObject({
            state: "unavailable",
        });
    });

    it("reports needs-download until prepared, streams progress, and switches selectable models", async () => {
        const fake = createFakeWebLlm();
        const client = createWebLlmAskAiClient({
            checkWebGpu: () => true,
            loadModule: async () => fake.module,
        });

        expect(await client.getStatus?.()).toMatchObject({
            state: "needs-download",
            downloadSize: "~380 MB",
        });

        const progress: number[] = [];
        const prepared = await client.prepare?.({
            onProgress(status) {
                if (
                    status.state === "downloading" &&
                    status.progress !== undefined
                ) {
                    progress.push(status.progress);
                }
            },
        });

        expect(prepared).toEqual({ state: "ready" });
        expect(progress).toEqual([0, 0.4, 1]);
        expect(fake.CreateMLCEngine).toHaveBeenCalledWith(
            DEFAULT_WEBLLM_MODEL_ID,
            expect.any(Object),
        );
        expect(await client.getStatus?.()).toEqual({ state: "ready" });

        // Switch to another configured model that is not cached yet
        const nextStatus = await client.selectModel?.(
            "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        );
        expect(client.getSelectedModel?.()).toBe(
            "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        );
        expect(nextStatus).toMatchObject({
            state: "needs-download",
            downloadSize: "~1.0 GB",
        });

        await client.prepare?.();
        expect(fake.reload).toHaveBeenCalledWith(
            "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        );
        expect(await client.getStatus?.()).toEqual({ state: "ready" });
    });

    it("supports custom model list and grounds answers with searchClient citations", async () => {
        const fake = createFakeWebLlm({
            cachedModels: new Set(["SmolLM2-360M-Instruct-q4f16_1-MLC"]),
        });
        const searchClient: SearchClient = {
            search: vi.fn<SearchClient["search"]>(async () => [
                {
                    id: "install",
                    type: "page" as const,
                    url: "/docs/install",
                    title: "Install",
                    content: "Run bun add pureform.",
                    score: 1,
                },
            ]),
        };

        const client = createWebLlmAskAiClient({
            models: [
                {
                    id: "SmolLM2-360M-Instruct-q4f16_1-MLC",
                    label: "SmolLM2 360M",
                    downloadSize: "~250 MB",
                },
            ],
            searchClient,
            siteTitle: "Pureform Docs",
            checkWebGpu: () => true,
            loadModule: async () => fake.module,
        });

        expect(client.getSelectedModel?.()).toBe(
            "SmolLM2-360M-Instruct-q4f16_1-MLC",
        );
        expect(await client.getStatus?.()).toMatchObject({ state: "ready" });

        const events: AskAiStreamEvent[] = [];
        const result = await client.ask(
            { messages: [{ role: "user", content: "How to install?" }] },
            { onEvent: (e) => events.push(e) },
        );

        expect(result.text).toBe("Use bun add pureform.");
        expect(result.citations).toEqual([
            { title: "Install", url: "/docs/install" },
        ]);
        expect(events.map((e) => e.type)).toEqual([
            "citations",
            "text",
            "text",
            "done",
        ]);
    });

    it("checks WebGPU via isSupported() without eagerly loading @mlc-ai/web-llm", async () => {
        const loadModule = vi.fn<() => Promise<WebLlmModuleLike>>(
            async () => createFakeWebLlm().module,
        );
        const supportedClient = createWebLlmAskAiClient({
            checkWebGpu: async () => true,
            loadModule,
        });
        const unsupportedClient = createWebLlmAskAiClient({
            checkWebGpu: async () => false,
            loadModule,
        });

        expect(await supportedClient.isSupported?.()).toBe(true);
        expect(await unsupportedClient.isSupported?.()).toBe(false);
        expect(loadModule).not.toHaveBeenCalled();
    });

    it("replaces default FP16 models with supported FP32 counterparts when shader-f16 is unavailable", async () => {
        const fake = createFakeWebLlm();
        const client = createWebLlmAskAiClient({
            checkWebGpu: () => true,
            checkShaderF16: () => false,
            loadModule: async () => fake.module,
        });

        const resolved = await client.getModels?.();
        expect(resolved?.map((m) => m.id)).toEqual([
            "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
            "SmolLM2-360M-Instruct-q4f32_1-MLC",
            "Llama-3.2-1B-Instruct-q4f32_1-MLC",
            "Qwen2.5-1.5B-Instruct-q4f32_1-MLC",
        ]);
        expect(resolved?.every((m) => !m.disabled)).toBe(true);
        expect(client.getSelectedModel?.()).toBe(
            "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
        );

        await client.prepare?.();

        expect(fake.CreateMLCEngine).toHaveBeenCalledWith(
            "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
            expect.any(Object),
        );
        expect(await client.getStatus?.()).toEqual({ state: "ready" });

        await client.selectModel?.("SmolLM2-360M-Instruct-q4f32_1-MLC");
        await client.prepare?.();

        expect(fake.reload).toHaveBeenCalledWith(
            "SmolLM2-360M-Instruct-q4f32_1-MLC",
        );
    });

    it("keeps user-provided models as-is without replacement, disabling entries with unmet requiredFeatures", async () => {
        const fake = createFakeWebLlm();
        const client = createWebLlmAskAiClient({
            models: [
                {
                    id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
                    label: "Qwen 2.5 0.5B (FP16)",
                    downloadSize: "~380 MB",
                    requiredFeatures: ["shader-f16"],
                },
                {
                    id: "SmolLM2-360M-Instruct-q4f32_1-MLC",
                    label: "SmolLM2 360M",
                    downloadSize: "~250 MB",
                    requiredFeatures: [],
                },
            ],
            checkWebGpu: () => true,
            checkFeatures: () => [],
            loadModule: async () => fake.module,
        });

        const resolved = await client.getModels?.();
        expect(resolved).toHaveLength(2);
        expect(resolved?.[0]).toMatchObject({
            id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
            disabled: true,
            disabledReason: "Requires WebGPU shader-f16",
        });
        expect(resolved?.[1]).toMatchObject({
            id: "SmolLM2-360M-Instruct-q4f32_1-MLC",
        });
        expect(resolved?.[1]?.disabled).toBeFalsy();
        expect(client.getSelectedModel?.()).toBe(
            "SmolLM2-360M-Instruct-q4f32_1-MLC",
        );

        await expect(
            client.selectModel?.("Qwen2.5-0.5B-Instruct-q4f16_1-MLC"),
        ).rejects.toThrow("Requires WebGPU shader-f16");

        await client.prepare?.();
        expect(fake.CreateMLCEngine).toHaveBeenCalledWith(
            "SmolLM2-360M-Instruct-q4f32_1-MLC",
            expect.any(Object),
        );
    });

    it("recovers automatically when WebLLM throws a disposed-object error before emitting text", async () => {
        const unload = vi.fn<() => Promise<void>>(async () => {});
        const createFirst = vi.fn<
            WebLlmEngineLike["chat"]["completions"]["create"]
        >(async () => {
            throw new Error("The current Object has already been disposed");
        });
        const createSecond = vi.fn<
            WebLlmEngineLike["chat"]["completions"]["create"]
        >(async () => ({
            async *[Symbol.asyncIterator]() {
                yield { choices: [{ delta: { content: "Recovered!" } }] };
            },
        }));

        let engineCount = 0;
        const CreateMLCEngine = vi.fn<WebLlmModuleLike["CreateMLCEngine"]>(
            async (): Promise<WebLlmEngineLike> => {
                engineCount += 1;
                const create = engineCount === 1 ? createFirst : createSecond;
                return {
                    reload: vi.fn<WebLlmEngineLike["reload"]>(async () => {}),
                    unload,
                    chat: { completions: { create } },
                };
            },
        );

        const client = createWebLlmAskAiClient({
            checkWebGpu: () => true,
            loadModule: async () => ({ CreateMLCEngine }),
        });

        await client.prepare?.();
        const result = await client.ask({
            messages: [{ role: "user", content: "How to configure?" }],
        });

        expect(result.text).toBe("Recovered!");
        expect(unload).toHaveBeenCalledTimes(1);
        expect(CreateMLCEngine).toHaveBeenCalledTimes(2);
    });

    it("serializes concurrent prepare calls and clears engine state on abort", async () => {
        let resolveLoad!: (engine: WebLlmEngineLike) => void;
        const unload = vi.fn<() => Promise<void>>(async () => {});
        const CreateMLCEngine = vi.fn<WebLlmModuleLike["CreateMLCEngine"]>(
            () =>
                new Promise<WebLlmEngineLike>((resolve) => {
                    resolveLoad = resolve;
                }),
        );

        const client = createWebLlmAskAiClient({
            checkWebGpu: () => true,
            loadModule: async () => ({ CreateMLCEngine }),
        });

        const controller = new AbortController();
        const first = client.prepare?.({ signal: controller.signal });
        const second = client.prepare?.({ signal: controller.signal });

        // Wait for ensureEngine to reach CreateMLCEngine
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(CreateMLCEngine).toHaveBeenCalledTimes(1);

        controller.abort();
        resolveLoad({
            reload: vi.fn<WebLlmEngineLike["reload"]>(async () => {}),
            unload,
            chat: {
                completions: {
                    create: vi.fn<
                        WebLlmEngineLike["chat"]["completions"]["create"]
                    >(async () => ({
                        async *[Symbol.asyncIterator]() {},
                    })),
                },
            },
        });

        await expect(first).rejects.toThrow("Model download aborted.");
        await expect(second).rejects.toThrow("Model download aborted.");
        expect(unload).toHaveBeenCalledTimes(1);

        // Next prepare should create a brand-new engine rather than calling reload() on the unloaded one
        CreateMLCEngine.mockImplementationOnce(async () => ({
            reload: vi.fn<WebLlmEngineLike["reload"]>(async () => {}),
            unload,
            chat: {
                completions: {
                    create: vi.fn<
                        WebLlmEngineLike["chat"]["completions"]["create"]
                    >(async () => ({
                        async *[Symbol.asyncIterator]() {},
                    })),
                },
            },
        }));

        await expect(client.prepare?.()).resolves.toEqual({ state: "ready" });
        expect(CreateMLCEngine).toHaveBeenCalledTimes(2);
    });
});
