import { createWebLlmAskAiClient } from "@pureform-docs/ai/webllm";
import {
    createBuiltinSearchEngine,
    createStaticSearchClient,
    type BuiltinSearchIndexData,
} from "@pureform-docs/core";
import { serializedIndex } from "virtual:pureform-docs/search";
import { siteUrl, source, tree } from "virtual:pureform-docs/source";

export { siteUrl, source as docsSource, tree as docsTree };

export const searchEngine = createBuiltinSearchEngine();
void searchEngine.deserialize(serializedIndex as BuiltinSearchIndexData);

export const searchClient = createStaticSearchClient(
    () => serializedIndex as BuiltinSearchIndexData,
    createBuiltinSearchEngine(),
);

export const webLlmAiClient = createWebLlmAskAiClient({
    searchClient,
    siteTitle: "Pureform Docs",
    getPageMarkdown: (url) =>
        source.getPages().find((page) => page.url === url)?.raw,
});
