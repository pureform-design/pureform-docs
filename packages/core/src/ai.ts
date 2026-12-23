import {
    EDIT_SOURCE_PROVIDERS,
    inferEditSourceProvider,
    type ResolvedEditSource,
} from "./edit-source.js";
import { normalizeUrl } from "./nav.js";
import type { SearchClient } from "./types.js";

export type AskAiRole = "user" | "assistant";

export interface AskAiCitation {
    readonly title: string;
    readonly url: string;
    readonly description?: string | undefined;
    readonly heading?: string | undefined;
}

export interface AskAiMessage {
    readonly id?: string | undefined;
    readonly role: AskAiRole;
    readonly content: string;
    readonly citations?: readonly AskAiCitation[] | undefined;
}

export interface AskAiRequest {
    readonly messages: readonly Pick<AskAiMessage, "role" | "content">[];
    readonly locale?: string | undefined;
    readonly version?: string | undefined;
    readonly currentUrl?: string | undefined;
}

export type AskAiStreamEvent =
    | {
          readonly type: "citations";
          readonly citations: readonly AskAiCitation[];
      }
    | { readonly type: "text"; readonly delta: string }
    | { readonly type: "error"; readonly message: string }
    | { readonly type: "done" };

/**
 * Where the AI client runs inference:
 * - `"server"`: Remote HTTP/SSE backend (no local model download).
 * - `"browser"`: Prepackaged browser built-in AI (e.g. W3C Prompt API `LanguageModel`).
 * - `"client"`: Downloadable client-side runtime (e.g. WebLLM, Transformers.js).
 */
export type AskAiRuntime = "server" | "browser" | "client";

export interface AskAiClientMetadata {
    /** Where inference executes. Defaults to `"server"` when omitted. */
    readonly runtime: AskAiRuntime;
    /** Optional provider or model label shown in the AI drawer (e.g. `"Browser AI"`, `"Qwen 2.5 1.5B"`). */
    readonly label?: string | undefined;
    /** Optional description shown before download or setup. */
    readonly description?: string | undefined;
    /** Optional human-readable download size hint (e.g. `"~1.0 GB"`). */
    readonly downloadSize?: string | undefined;
}

export type AskAiClientStatus =
    | { readonly state: "ready"; readonly detail?: string | undefined }
    | {
          readonly state: "needs-download";
          readonly detail?: string | undefined;
          readonly downloadSize?: string | undefined;
      }
    | {
          readonly state: "downloading";
          /** Normalized progress in `0..1`, or `undefined` when indeterminate. */
          readonly progress?: number | undefined;
          readonly detail?: string | undefined;
      }
    | {
          readonly state: "unavailable";
          readonly reason?: string | undefined;
      };

export interface AskAiPrepareOptions {
    readonly signal?: AbortSignal | undefined;
    readonly onProgress?: ((status: AskAiClientStatus) => void) | undefined;
}

export interface AskAiModelOption {
    /** Stable model identifier (e.g. `"Qwen2.5-0.5B-Instruct-q4f16_1-MLC"`). */
    readonly id: string;
    /** Human-readable display name shown in the model selector. */
    readonly label: string;
    /** Optional short description or trade-off note. */
    readonly description?: string | undefined;
    /** Optional human-readable download size hint (e.g. `"~380 MB"`). */
    readonly downloadSize?: string | undefined;
    /** Runtime features required by this model (e.g. `["shader-f16"]`). */
    readonly requiredFeatures?: readonly string[] | undefined;
    /** Whether this model is disabled in the current runtime environment. */
    readonly disabled?: boolean | undefined;
    /** Optional subtitle explaining why this model is disabled. */
    readonly disabledReason?: string | undefined;
}

export interface AskAiClient {
    /** Static metadata describing where and how this client runs inference. */
    readonly metadata?: AskAiClientMetadata | undefined;
    /** Optional list of selectable models exposed by this client. */
    readonly models?: readonly AskAiModelOption[] | undefined;
    /**
     * Resolve selectable models with runtime capability checks applied
     * (e.g. marking models whose `requirements` are missing as `disabled` with
     * a `disabledReason`). Falls back to `models` when omitted.
     */
    getModels?():
        | Promise<readonly AskAiModelOption[]>
        | readonly AskAiModelOption[];
    /** Return the currently selected model ID when `models` is provided. */
    getSelectedModel?(): string | undefined;
    /**
     * Switch the active model. Returns the updated status, or `void` to prompt
     * the UI to re-check `getStatus()`.
     */
    selectModel?(
        modelId: string,
    ): Promise<AskAiClientStatus | void> | AskAiClientStatus | void;
    /**
     * Lightweight system-requirements check (e.g. Browser AI or WebGPU support)
     * run before enabling Ask AI, without loading heavy model runtimes or weights.
     * When omitted, `isAskAiClientSupported()` falls back to `getStatus()`.
     */
    isSupported?(): Promise<boolean> | boolean;
    /**
     * Inspect the client's current readiness (e.g. browser support or cached weights).
     * When omitted, the UI treats the client as `{ state: "ready" }`.
     */
    getStatus?(): Promise<AskAiClientStatus> | AskAiClientStatus;
    /**
     * Download, initialize, or warm up a local model before answering questions.
     * Invoked when the user triggers setup from the `"needs-download"` state.
     */
    prepare?(options?: AskAiPrepareOptions): Promise<AskAiClientStatus>;
    ask(
        request: AskAiRequest,
        options?: {
            readonly signal?: AbortSignal | undefined;
            readonly onEvent?: ((event: AskAiStreamEvent) => void) | undefined;
        },
    ): Promise<{
        readonly text: string;
        readonly citations: readonly AskAiCitation[];
    }>;
}

export type BuiltinLlmProviderId =
    | "source"
    | "markdown"
    | "scira"
    | "chatgpt"
    | "claude"
    | "cursor";

export type LlmProviderId = BuiltinLlmProviderId | (string & {});

export interface LlmOpenContext {
    /** Absolute or site-relative URL to the page's Markdown source. */
    readonly markdownUrl: string;
    /** Optional page title included in the default prompt. */
    readonly pageTitle?: string | undefined;
    /** Resolved prompt text sent to external AI providers. */
    readonly prompt: string;
    /** Optional source/edit URL for the current page (any Git host or custom source). */
    readonly sourceUrl?: string | undefined;
    /** Optional custom label for the source link (e.g. `"Open in GitLab"`). */
    readonly sourceLabel?: string | undefined;
    /** Optional source provider identifier (e.g. `"github"`, `"gitlab"`, `"bitbucket"`, `"codeberg"`). */
    readonly sourceProvider?: string | undefined;
}

export interface LlmProviderLink {
    readonly id: string;
    readonly label: string;
    readonly href: string;
    /** Optional icon identifier resolved by the UI (e.g. `"github"`, `"gitlab"`, `"source"`, `"markdown"`, `"scira"`, `"chatgpt"`, `"claude"`, `"cursor"`). */
    readonly icon?: string | undefined;
}

export interface LlmProviderPreset {
    readonly id: string;
    readonly label: string;
    /** Optional dynamic label resolver overriding `label` from context. */
    readonly resolveLabel?: ((context: LlmOpenContext) => string) | undefined;
    /** Optional icon identifier resolved by the UI. Defaults to `id`. */
    readonly icon?: string | undefined;
    /** Optional dynamic icon identifier resolver overriding `icon` from context. */
    readonly resolveIcon?:
        | ((context: LlmOpenContext) => string | undefined)
        | undefined;
    /**
     * Build the target URL from page context.
     * Return `undefined` to omit this option when unavailable (for example when `sourceUrl` is not set).
     */
    readonly buildUrl: (context: LlmOpenContext) => string | undefined;
}

export type LlmProviderConfig = BuiltinLlmProviderId | LlmProviderPreset;

export interface BuildLlmProviderLinksOptions {
    /** Absolute or site-relative URL to the page's Markdown source (e.g. `https://docs.example.com/docs/intro.md`). */
    readonly markdownUrl: string;
    /** Optional page title included in the default prompt. */
    readonly pageTitle?: string | undefined;
    /** Custom prompt text sent to external AI providers. */
    readonly prompt?: string | undefined;
    /** Optional source/edit URL or resolved edit source for the current page (enables the `"source"` preset). */
    readonly editSource?: string | ResolvedEditSource | undefined;
    /** Optional source URL shorthand (equivalent to `editSource: url`). */
    readonly sourceUrl?: string | undefined;
    /** Optional custom label for the source link (e.g. `"Open in GitLab"`). */
    readonly sourceLabel?: string | undefined;
    /** Optional provider identifier for the source link (e.g. `"gitlab"`, `"codeberg"`). */
    readonly sourceProvider?: string | undefined;
    /**
     * Ordered list of built-in provider IDs and/or custom provider presets.
     * Defaults to `DEFAULT_LLM_PROVIDERS` (`source`, `markdown`, `scira`, `chatgpt`, `claude`, `cursor`).
     */
    readonly providers?: readonly LlmProviderConfig[] | undefined;
}

function resolveSourceOpenLabel(context: LlmOpenContext): string {
    if (context.sourceLabel) return context.sourceLabel;
    const providerId =
        context.sourceProvider ?? inferEditSourceProvider(context.sourceUrl);
    if (providerId && Object.hasOwn(EDIT_SOURCE_PROVIDERS, providerId)) {
        const preset =
            EDIT_SOURCE_PROVIDERS[
                providerId as keyof typeof EDIT_SOURCE_PROVIDERS
            ];
        if (preset.openLabel) return preset.openLabel;
    }
    return "Open source";
}

function resolveSourceIcon(context: LlmOpenContext): string {
    return (
        context.sourceProvider ??
        inferEditSourceProvider(context.sourceUrl) ??
        "source"
    );
}

export const LLM_PROVIDER_PRESETS: Readonly<
    Record<BuiltinLlmProviderId, LlmProviderPreset>
> = {
    source: {
        id: "source",
        label: "Open source",
        icon: "source",
        resolveLabel: resolveSourceOpenLabel,
        resolveIcon: resolveSourceIcon,
        buildUrl: ({ sourceUrl }) => sourceUrl || undefined,
    },
    markdown: {
        id: "markdown",
        label: "View as Markdown",
        icon: "markdown",
        buildUrl: ({ markdownUrl }) => markdownUrl || undefined,
    },
    scira: {
        id: "scira",
        label: "Open in Scira AI",
        icon: "scira",
        buildUrl: ({ prompt }) =>
            `https://scira.ai/?q=${encodeURIComponent(prompt)}`,
    },
    chatgpt: {
        id: "chatgpt",
        label: "Open in ChatGPT",
        icon: "chatgpt",
        buildUrl: ({ prompt }) =>
            `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`,
    },
    claude: {
        id: "claude",
        label: "Open in Claude",
        icon: "claude",
        buildUrl: ({ prompt }) =>
            `https://claude.ai/new?q=${encodeURIComponent(prompt)}`,
    },
    cursor: {
        id: "cursor",
        label: "Open in Cursor",
        icon: "cursor",
        buildUrl: ({ prompt }) =>
            `https://cursor.com/link/prompt?text=${encodeURIComponent(prompt)}`,
    },
};

export const DEFAULT_LLM_PROVIDERS: readonly LlmProviderPreset[] = [
    LLM_PROVIDER_PRESETS.source,
    LLM_PROVIDER_PRESETS.markdown,
    LLM_PROVIDER_PRESETS.scira,
    LLM_PROVIDER_PRESETS.chatgpt,
    LLM_PROVIDER_PRESETS.claude,
    LLM_PROVIDER_PRESETS.cursor,
];

/**
 * Resolve the `.md` URL for a documentation page URL, optionally prefixed with `siteUrl`.
 */
export function buildPageMarkdownUrl(
    pageUrl: string,
    options: {
        readonly siteUrl?: string | undefined;
        readonly markdownExtension?: string | undefined;
    } = {},
): string {
    const ext = options.markdownExtension ?? ".md";
    const clean = normalizeUrl(pageUrl);
    const mdPath = clean === "/" ? `/index${ext}` : `${clean}${ext}`;
    if (!options.siteUrl) return mdPath;
    const trimmed = options.siteUrl.replace(/\/+$/, "");
    return `${trimmed}${mdPath.startsWith("/") ? mdPath : `/${mdPath}`}`;
}

/**
 * Build external "Open source / View as Markdown / Scira AI / ChatGPT / Claude / Cursor / ..."
 * links from the page's Markdown URL and optional edit/source metadata.
 */
export function buildLlmProviderLinks(
    options: BuildLlmProviderLinksOptions,
): readonly LlmProviderLink[] {
    const configured = options.providers ?? DEFAULT_LLM_PROVIDERS;
    const titleHint = options.pageTitle ? ` ("${options.pageTitle}")` : "";
    const prompt =
        options.prompt ??
        `Read ${options.markdownUrl}${titleHint} and help me answer questions about it.`;

    const resolvedSource =
        typeof options.editSource === "string"
            ? { url: options.editSource }
            : options.editSource;
    const sourceUrl = options.sourceUrl ?? resolvedSource?.url;
    const sourceLabel = options.sourceLabel ?? resolvedSource?.openLabel;
    const sourceProvider = options.sourceProvider ?? resolvedSource?.provider;

    const context: LlmOpenContext = {
        markdownUrl: options.markdownUrl,
        pageTitle: options.pageTitle,
        prompt,
        sourceUrl,
        sourceLabel,
        sourceProvider,
    };

    const links: LlmProviderLink[] = [];
    for (const entry of configured) {
        const preset =
            typeof entry === "string" ? LLM_PROVIDER_PRESETS[entry] : entry;
        if (!preset) continue;
        const href = preset.buildUrl(context);
        if (!href) continue;
        links.push({
            id: preset.id,
            label: preset.resolveLabel
                ? preset.resolveLabel(context)
                : preset.label,
            href,
            icon:
                (preset.resolveIcon
                    ? preset.resolveIcon(context)
                    : undefined) ??
                preset.icon ??
                preset.id,
        });
    }
    return links;
}

/**
 * Format an `AskAiStreamEvent` as a Server-Sent Event frame.
 */
export function formatAskAiSseEvent(event: AskAiStreamEvent): string {
    return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Parse a buffered SSE stream string into complete `AskAiStreamEvent` objects plus any trailing incomplete buffer.
 */
export function parseAskAiSseBuffer(buffer: string): {
    readonly events: readonly AskAiStreamEvent[];
    readonly remainder: string;
} {
    const events: AskAiStreamEvent[] = [];
    const normalized = buffer.replace(/\r\n/g, "\n");
    const frames = normalized.split("\n\n");
    const remainder = frames.pop() ?? "";

    for (const frame of frames) {
        const dataLines: string[] = [];
        for (const line of frame.split("\n")) {
            if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trimStart());
            }
        }
        if (dataLines.length === 0) continue;
        const raw = dataLines.join("\n").trim();
        if (!raw || raw === "[DONE]") continue;
        try {
            const parsed = JSON.parse(raw) as AskAiStreamEvent;
            if (parsed && typeof parsed.type === "string") {
                events.push(parsed);
            }
        } catch {
            // Ignore malformed SSE JSON frames.
        }
    }

    return { events, remainder };
}

export interface FetchAskAiClientOptions {
    /** Endpoint URL for `createDocsAiHandler` (defaults to `"/api/ai"`). */
    readonly endpoint?: string | undefined;
    readonly headers?: Readonly<Record<string, string>> | undefined;
    readonly fetchImpl?: typeof fetch | undefined;
    /** Optional label displayed in the AI drawer header. */
    readonly label?: string | undefined;
    /** Optional description displayed in the AI drawer. */
    readonly description?: string | undefined;
}

/**
 * Create a browser/edge-compatible `AskAiClient` that streams SSE events from `createDocsAiHandler`.
 */
export function createFetchAskAiClient(
    options: FetchAskAiClientOptions = {},
): AskAiClient {
    const endpoint = options.endpoint ?? "/api/ai";
    const fetchFn = options.fetchImpl ?? fetch;

    return {
        metadata: {
            runtime: "server",
            ...(options.label ? { label: options.label } : {}),
            ...(options.description
                ? { description: options.description }
                : {}),
        },
        getStatus() {
            return { state: "ready" };
        },
        async ask(request, callOptions) {
            const response = await fetchFn(endpoint, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    accept: "text/event-stream",
                    ...options.headers,
                },
                body: JSON.stringify(request),
                ...(callOptions?.signal ? { signal: callOptions.signal } : {}),
            });

            if (!response.ok) {
                let message = `AI request failed with status ${response.status}`;
                try {
                    const errBody = (await response.json()) as {
                        readonly error?: string;
                    };
                    if (typeof errBody.error === "string" && errBody.error) {
                        message = errBody.error;
                    }
                } catch {
                    // Fall back to HTTP status message.
                }
                throw new Error(message);
            }

            let text = "";
            let citations: readonly AskAiCitation[] = [];

            const handleEvent = (event: AskAiStreamEvent) => {
                if (event.type === "citations") {
                    citations = event.citations;
                } else if (event.type === "text") {
                    text += event.delta;
                } else if (event.type === "error") {
                    callOptions?.onEvent?.(event);
                    throw new Error(event.message);
                }
                callOptions?.onEvent?.(event);
            };

            if (!response.body) {
                const raw = await response.text();
                const parsed = parseAskAiSseBuffer(`${raw}\n\n`);
                for (const event of parsed.events) {
                    handleEvent(event);
                }
                return { text, citations };
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    const parsed = parseAskAiSseBuffer(buffer);
                    buffer = parsed.remainder;
                    for (const event of parsed.events) {
                        handleEvent(event);
                    }
                }
                buffer += decoder.decode();
                if (buffer.trim()) {
                    const parsed = parseAskAiSseBuffer(`${buffer}\n\n`);
                    for (const event of parsed.events) {
                        handleEvent(event);
                    }
                }
            } finally {
                reader.releaseLock();
            }

            return { text, citations };
        },
    };
}

export type BrowserAiAvailability =
    | "available"
    | "downloadable"
    | "downloading"
    | "unavailable";

export interface BrowserLanguageModelPromptMessage {
    readonly role: "system" | "user" | "assistant";
    readonly content: string;
}

export interface BrowserLanguageModelSession {
    promptStreaming(
        input: string,
        options?: { readonly signal?: AbortSignal | undefined },
    ): ReadableStream<string> | AsyncIterable<string>;
    prompt?(
        input: string,
        options?: { readonly signal?: AbortSignal | undefined },
    ): Promise<string>;
    destroy?(): void;
}

export interface BrowserLanguageModelDownloadProgressEvent {
    readonly loaded?: number | undefined;
    readonly total?: number | undefined;
}

export interface BrowserLanguageModelDownloadMonitor {
    addEventListener(
        type: "downloadprogress",
        listener: (event: BrowserLanguageModelDownloadProgressEvent) => void,
    ): void;
}

export interface BrowserLanguageModelCreateOptions {
    readonly initialPrompts?:
        | readonly BrowserLanguageModelPromptMessage[]
        | undefined;
    readonly systemPrompt?: string | undefined;
    readonly signal?: AbortSignal | undefined;
    readonly temperature?: number | undefined;
    readonly topK?: number | undefined;
    readonly monitor?:
        | ((monitor: BrowserLanguageModelDownloadMonitor) => void)
        | undefined;
}

export interface BrowserLanguageModelFactory {
    availability?(): Promise<string>;
    capabilities?(): Promise<{ readonly available?: string | undefined }>;
    create(
        options?: BrowserLanguageModelCreateOptions,
    ): Promise<BrowserLanguageModelSession>;
}

interface ResolvedBrowserLanguageModel {
    readonly factory: BrowserLanguageModelFactory;
    readonly legacy: boolean;
}

function resolveBrowserLanguageModel(
    override?: BrowserLanguageModelFactory,
): ResolvedBrowserLanguageModel | undefined {
    if (override) {
        return {
            factory: override,
            legacy:
                typeof override.availability !== "function" &&
                typeof override.capabilities === "function",
        };
    }

    const g = globalThis as unknown as {
        readonly LanguageModel?: BrowserLanguageModelFactory | undefined;
        readonly ai?:
            | {
                  readonly languageModel?:
                      | BrowserLanguageModelFactory
                      | undefined;
              }
            | undefined;
    };

    if (g.LanguageModel && typeof g.LanguageModel.create === "function") {
        return { factory: g.LanguageModel, legacy: false };
    }

    if (
        g.ai?.languageModel &&
        typeof g.ai.languageModel.create === "function"
    ) {
        return { factory: g.ai.languageModel, legacy: true };
    }

    return undefined;
}

function normalizeBrowserAiAvailability(
    raw: string | undefined,
): BrowserAiAvailability {
    if (raw === "available" || raw === "readily") return "available";
    if (raw === "downloadable" || raw === "after-download") {
        return "downloadable";
    }
    if (raw === "downloading") return "downloading";
    return "unavailable";
}

/**
 * Inspect the browser's built-in Prompt API (`LanguageModel`, with fallback to
 * legacy `ai.languageModel`) availability in the current runtime.
 */
export async function getBrowserAiAvailability(
    languageModel?: BrowserLanguageModelFactory,
): Promise<BrowserAiAvailability> {
    const resolved = resolveBrowserLanguageModel(languageModel);
    if (!resolved) return "unavailable";

    try {
        if (typeof resolved.factory.availability === "function") {
            return normalizeBrowserAiAvailability(
                await resolved.factory.availability(),
            );
        }
        if (typeof resolved.factory.capabilities === "function") {
            const caps = await resolved.factory.capabilities();
            return normalizeBrowserAiAvailability(caps?.available);
        }
        return "available";
    } catch {
        return "unavailable";
    }
}

/**
 * Returns `true` when the browser's built-in Prompt API (`LanguageModel`) is
 * usable (`"available"`, `"downloadable"`, or `"downloading"`).
 */
export async function isBrowserAiAvailable(
    languageModel?: BrowserLanguageModelFactory,
): Promise<boolean> {
    return (await getBrowserAiAvailability(languageModel)) !== "unavailable";
}

export interface BrowserAskAiClientOptions {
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
    /** Maximum total characters of documentation context (default `10000`). */
    readonly maxContextChars?: number | undefined;
    /** Sampling temperature override for `LanguageModel.create`. */
    readonly temperature?: number | undefined;
    /** Top-K override for `LanguageModel.create`. */
    readonly topK?: number | undefined;
    /** Optional label displayed in the AI drawer (defaults to `"Browser AI"`). */
    readonly label?: string | undefined;
    /** Optional description displayed when a download is required. */
    readonly description?: string | undefined;
    /** Optional human-readable download size hint shown before downloading. */
    readonly downloadSize?: string | undefined;
    /** Optional `LanguageModel` implementation override (useful for tests). */
    readonly languageModel?: BrowserLanguageModelFactory | undefined;
}

async function* iterateChunks(
    source: ReadableStream<string> | AsyncIterable<string>,
): AsyncGenerator<string> {
    if (
        typeof (source as ReadableStream<string>).getReader === "function" &&
        !(Symbol.asyncIterator in source)
    ) {
        const reader = (source as ReadableStream<string>).getReader();
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (typeof value === "string") yield value;
            }
        } finally {
            reader.releaseLock();
        }
        return;
    }

    for await (const chunk of source as AsyncIterable<string>) {
        if (typeof chunk === "string") yield chunk;
    }
}

function mapBrowserAvailabilityToStatus(
    availability: BrowserAiAvailability,
    options: BrowserAskAiClientOptions,
): AskAiClientStatus {
    if (availability === "available") {
        return { state: "ready" };
    }
    if (availability === "downloadable") {
        return {
            state: "needs-download",
            detail:
                options.description ??
                "Your browser supports built-in AI, but its on-device model needs to be downloaded before first use.",
            ...(options.downloadSize
                ? { downloadSize: options.downloadSize }
                : {}),
        };
    }
    if (availability === "downloading") {
        return {
            state: "downloading",
            detail: "Downloading your browser's built-in AI model...",
        };
    }
    return {
        state: "unavailable",
        reason: "Browser built-in AI (LanguageModel) is not available in this browser.",
    };
}

/**
 * Check whether an `AskAiClient`'s system requirements are met in the current
 * runtime. Prefers the lightweight `isSupported()` hook when provided so heavy
 * client runtimes are not loaded just to probe availability.
 */
export async function isAskAiClientSupported(
    client: AskAiClient,
): Promise<boolean> {
    try {
        if (typeof client.isSupported === "function") {
            return Boolean(await client.isSupported());
        }
        if (typeof client.getStatus === "function") {
            const status = await client.getStatus();
            return status.state !== "unavailable";
        }
        return true;
    } catch {
        return false;
    }
}

/**
 * Evaluate an ordered list of candidate `AskAiClient`s and return the first one
 * whose system requirements are met (e.g. `[browserAi, webLlm]`), or `undefined`
 * if none are supported in the current environment.
 */
export async function resolveAskAiClient(
    clients: readonly AskAiClient[],
): Promise<AskAiClient | undefined> {
    for (const client of clients) {
        if (await isAskAiClientSupported(client)) {
            return client;
        }
    }
    return undefined;
}

/**
 * Create a zero-backend `AskAiClient` powered by the browser's built-in
 * Prompt API (`LanguageModel`) grounded with client-side documentation search.
 */
export function createBrowserAskAiClient(
    options: BrowserAskAiClientOptions = {},
): AskAiClient {
    const maxContextPages = options.maxContextPages ?? 4;
    const maxContextChars = options.maxContextChars ?? 10_000;

    return {
        metadata: {
            runtime: "browser",
            label: options.label ?? "Browser AI",
            ...(options.description
                ? { description: options.description }
                : {}),
            ...(options.downloadSize
                ? { downloadSize: options.downloadSize }
                : {}),
        },
        isSupported() {
            return isBrowserAiAvailable(options.languageModel);
        },
        async getStatus() {
            const availability = await getBrowserAiAvailability(
                options.languageModel,
            );
            return mapBrowserAvailabilityToStatus(availability, options);
        },
        async prepare(prepareOptions) {
            const resolved = resolveBrowserLanguageModel(options.languageModel);
            if (!resolved) {
                return {
                    state: "unavailable",
                    reason: "Browser built-in AI (LanguageModel) is not available in this browser.",
                };
            }

            const availability = await getBrowserAiAvailability(
                resolved.factory,
            );
            if (availability === "unavailable") {
                return mapBrowserAvailabilityToStatus(availability, options);
            }
            if (availability === "available") {
                return { state: "ready" };
            }

            prepareOptions?.onProgress?.({
                state: "downloading",
                progress: 0,
                detail: "Downloading your browser's built-in AI model...",
            });

            const session = await resolved.factory.create({
                ...(prepareOptions?.signal
                    ? { signal: prepareOptions.signal }
                    : {}),
                monitor(monitor) {
                    monitor.addEventListener("downloadprogress", (event) => {
                        const loaded = event.loaded;
                        const total = event.total;
                        let progress: number | undefined;
                        if (typeof loaded === "number") {
                            if (typeof total === "number" && total > 0) {
                                progress = Math.min(
                                    1,
                                    Math.max(0, loaded / total),
                                );
                            } else if (loaded >= 0 && loaded <= 1) {
                                progress = loaded;
                            }
                        }
                        prepareOptions?.onProgress?.({
                            state: "downloading",
                            progress,
                            detail: "Downloading your browser's built-in AI model...",
                        });
                    });
                },
            });
            session.destroy?.();
            return { state: "ready" };
        },
        async ask(request, callOptions) {
            const resolved = resolveBrowserLanguageModel(options.languageModel);
            if (!resolved) {
                throw new Error(
                    "Browser Prompt API (LanguageModel) is not available in this browser.",
                );
            }

            const availability = await getBrowserAiAvailability(
                resolved.factory,
            );
            if (availability === "unavailable") {
                throw new Error(
                    "Browser LanguageModel is unavailable on this device.",
                );
            }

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
            const systemPrompt = systemParts.join("\n\n");

            const priorMessages = request.messages.slice(0, -1);
            const createOptions: BrowserLanguageModelCreateOptions =
                resolved.legacy
                    ? {
                          systemPrompt,
                          ...(callOptions?.signal
                              ? { signal: callOptions.signal }
                              : {}),
                          ...(options.temperature !== undefined
                              ? { temperature: options.temperature }
                              : {}),
                          ...(options.topK !== undefined
                              ? { topK: options.topK }
                              : {}),
                      }
                    : {
                          initialPrompts: [
                              { role: "system", content: systemPrompt },
                              ...priorMessages.map((m) => ({
                                  role: m.role,
                                  content: m.content,
                              })),
                          ],
                          ...(callOptions?.signal
                              ? { signal: callOptions.signal }
                              : {}),
                          ...(options.temperature !== undefined
                              ? { temperature: options.temperature }
                              : {}),
                          ...(options.topK !== undefined
                              ? { topK: options.topK }
                              : {}),
                      };

            const session = await resolved.factory.create(createOptions);
            let text = "";

            try {
                const promptText =
                    resolved.legacy && priorMessages.length > 0
                        ? [
                              ...priorMessages.map(
                                  (m) =>
                                      `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`,
                              ),
                              `User: ${query}`,
                          ].join("\n\n")
                        : query;

                const stream = session.promptStreaming(
                    promptText,
                    callOptions?.signal
                        ? { signal: callOptions.signal }
                        : undefined,
                );

                for await (const chunk of iterateChunks(stream)) {
                    if (callOptions?.signal?.aborted) break;
                    const delta =
                        resolved.legacy &&
                        text.length > 0 &&
                        chunk.startsWith(text)
                            ? chunk.slice(text.length)
                            : chunk;
                    if (!delta) continue;
                    text += delta;
                    callOptions?.onEvent?.({ type: "text", delta });
                }

                callOptions?.onEvent?.({ type: "done" });
                return { text, citations };
            } finally {
                session.destroy?.();
            }
        },
    };
}
