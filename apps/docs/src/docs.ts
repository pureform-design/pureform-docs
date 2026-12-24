import { createWebLlmAskAiClient } from "@pureform-docs/ai/webllm";
import {
    createBrowserAskAiClient,
    createStaticSearchClient,
    type AskAiClient,
    type BuiltinSearchIndexData,
    type HybridSearchIndexData,
    type SemanticSearchIndexData,
} from "@pureform-docs/core";
import { createTransformersHybridSearchEngine } from "@pureform-docs/search-transformers";
import { serializedIndex } from "virtual:pureform-docs/search";
import { siteUrl, source, tree } from "virtual:pureform-docs/source";

export { siteUrl, source as docsSource, tree as docsTree };

type DocsHybridIndexData = HybridSearchIndexData<
    BuiltinSearchIndexData,
    SemanticSearchIndexData
>;

export const searchEngine = createTransformersHybridSearchEngine({
    semanticMode: "non-blocking",
});
void searchEngine.deserialize(serializedIndex as DocsHybridIndexData);

export const searchClient = createStaticSearchClient(
    () => serializedIndex as DocsHybridIndexData,
    createTransformersHybridSearchEngine({
        semanticMode: "non-blocking",
    }),
);

const getPageMarkdown = (url: string) =>
    source.getPages().find((page) => page.url === url)?.raw;

export const browserAiClient = createBrowserAskAiClient({
    searchClient,
    siteTitle: "Pureform Docs",
    getPageMarkdown,
});

export const webLlmAiClient = createWebLlmAskAiClient({
    searchClient,
    siteTitle: "Pureform Docs",
    getPageMarkdown,
});

/**
 * Ordered client-side AI fallback chain: prefer built-in Browser AI
 * (`LanguageModel`), fall back to WebLLM (WebGPU), and hide Ask AI when
 * neither runtime is supported.
 */
export const aiClients: readonly AskAiClient[] = [
    browserAiClient,
    webLlmAiClient,
];
