export type { TocEntry } from "@pureform-mdx/core";
export {
    buildLlmProviderLinks,
    buildPageMarkdownUrl,
    createBrowserAskAiClient,
    createFetchAskAiClient,
    DEFAULT_LLM_PROVIDERS,
    formatAskAiSseEvent,
    getBrowserAiAvailability,
    isAskAiClientSupported,
    isBrowserAiAvailable,
    LLM_PROVIDER_PRESETS,
    parseAskAiSseBuffer,
    resolveAskAiClient,
    type AskAiCitation,
    type AskAiClient,
    type AskAiClientMetadata,
    type AskAiClientStatus,
    type AskAiMessage,
    type AskAiModelOption,
    type AskAiPrepareOptions,
    type AskAiRequest,
    type AskAiRole,
    type AskAiRuntime,
    type AskAiStreamEvent,
    type BrowserAiAvailability,
    type BrowserAskAiClientOptions,
    type BrowserLanguageModelCreateOptions,
    type BrowserLanguageModelDownloadMonitor,
    type BrowserLanguageModelDownloadProgressEvent,
    type BrowserLanguageModelFactory,
    type BrowserLanguageModelPromptMessage,
    type BrowserLanguageModelSession,
    type BuildLlmProviderLinksOptions,
    type BuiltinLlmProviderId,
    type FetchAskAiClientOptions,
    type LlmOpenContext,
    type LlmProviderConfig,
    type LlmProviderId,
    type LlmProviderLink,
    type LlmProviderPreset,
} from "./ai.js";
export { defineDocsConfig } from "./config.js";
export {
    EDIT_SOURCE_PROVIDERS,
    inferEditSourceProvider,
    parseGitRemoteUrl,
    resolveEditSource,
    resolveEditUrl,
    resolveSourceFileUrl,
    type BuiltinEditSourceProviderId,
    type EditSourceBaseUrlOptions,
    type EditSourceConfig,
    type EditSourceContext,
    type EditSourceFileContext,
    type EditSourceProviderOptions,
    type EditSourceProviderPreset,
    type ResolvedEditSource,
    type ResolveSourceFileUrlOptions,
} from "./edit-source.js";
export {
    extractCodeCitations,
    formatCodeCiteIssues,
    validateCodeCitations,
    type CodeCiteCheckOptions,
    type CodeCiteFileReader,
    type CodeCiteIssue,
    type CodeCiteIssueReason,
    type CodeCitePageInput,
    type CodeCiteSymbolContext,
    type CodeCiteSymbolVerifier,
    type ExtractedCodeCitation,
} from "./code-cite-check.js";
export {
    createCodeCiteMarkdownHandlers,
    expandCodeCiteDirectives,
    formatCodeCiteMarkdown,
    normalizeCanonicalRepoPath,
    stripCodeCiteForToc,
    type CodeCiteFormatOptions,
    type CodeCiteProps,
    type MdxDowngradeHandler,
} from "./code-cite.js";
export {
    buildAtomFeed,
    buildRssFeed,
    createFeedHandler,
    type FeedConfig,
    type FeedFormat,
    type FeedOptions,
} from "./feed.js";
export {
    buildPageUrl,
    extractLocaleFromSegments,
    normalizeBaseUrl,
    resolveLocale,
    validateI18nConfig,
} from "./i18n.js";
export {
    checkDocsLinks,
    formatBrokenLinks,
    type BrokenLink,
    type BrokenLinkReason,
    type LinkCheckOptions,
} from "./link-check.js";
export {
    parseMarkdown,
    parseMarkdownInline,
    sanitizeMarkdownHref,
    type MarkdownBlock,
    type MarkdownInline,
} from "./markdown.js";
export {
    buildLlmsFullTxt,
    buildLlmsTxt,
    createLlmsHandler,
    createMarkdownPageHandler,
} from "./llms.js";
export {
    resolveOgImagePath,
    type OgFontConfig,
    type OgImageOptions,
} from "./og.js";
export {
    buildBuiltinCommandActions,
    filterCommandActions,
    matchesCommandAction,
    stepPaletteIndex,
    toggleDocumentTheme,
    type BuiltinCommandActionsOptions,
} from "./command-palette.js";
export {
    AI_MODEL_STORAGE_KEY,
    buildPageFeedbackPayload,
    clearSavedAiModel,
    readSavedAiModel,
    readSyncedTab,
    resolveInitialSyncedTab,
    subscribeSyncedTab,
    TAB_SYNC_EVENT,
    writeSavedAiModel,
    writeSyncedTab,
    type TabSyncDetail,
} from "./preferences.js";
export {
    estimateReadingTime,
    formatReadingTime,
    type ReadingTime,
    type ReadingTimeOptions,
} from "./reading-time.js";
export {
    buildSitemapXml,
    createSitemapHandler,
    escapeXml,
    type SitemapChangeFreq,
    type SitemapOptions,
    type SitemapUrlEntry,
} from "./sitemap.js";
export {
    findBreadcrumbs,
    findNeighbour,
    flattenTree,
    getSidebarTabs,
    isActiveUrl,
    normalizeUrl,
} from "./nav.js";
export { buildPageTree, type BuildPageTreeOptions } from "./page-tree.js";
export { createDocsPageCache, type DocsPageCache } from "./page-cache.js";
export {
    frontmatterSchema,
    humanizeSlug,
    metaJsonSchema,
    parseFrontmatter,
    parseMetaJson,
} from "./schemas.js";
export {
    createBuiltinSearchEngine,
    type BuiltinSearchIndexData,
} from "./search/builtin.js";
export {
    chunkSearchDocument,
    hashChunkText,
    type ChunkSearchDocumentOptions,
    type SearchChunk,
} from "./search/chunking.js";
export {
    createRemoteSearchClient,
    createServerSearchHandler,
    createStaticSearchClient,
    extractSearchDocument,
    stripMarkdown,
} from "./search/handlers.js";
export {
    createHybridSearchEngine,
    fuseSearchHitsRrf,
    type HybridSearchEngineOptions,
    type HybridSearchIndexData,
} from "./search/hybrid.js";
export {
    cosineSimilarity,
    createOpenAICompatibleEmbedder,
    createSemanticSearchEngine,
    dotProduct,
    normalizeVector,
    type EmbeddingCache,
    type OpenAICompatibleEmbedderOptions,
    type SearchEmbedder,
    type SearchEmbedOptions,
    type SemanticSearchEngineOptions,
    type SemanticSearchIndexData,
    type SerializedSemanticChunk,
    type VectorQuantization,
} from "./search/semantic.js";
export { createDocsSource } from "./source.js";
export {
    DocsSourceError,
    type BreadcrumbItem,
    type CommandAction,
    type DocsConfig,
    type DocsFrontmatter,
    type DocsLinkPrefetch,
    type DocsLinkProps,
    type DocsPage,
    type DocsRawMeta,
    type DocsRawPage,
    type DocsSource,
    type DocsSourceInput,
    type DocsVersionInfo,
    type EditLinkConfig,
    type FrameworkAdapter,
    type GitLastUpdatedOptions,
    type I18nConfig,
    type LlmsOptions,
    type MetaJson,
    type PageFeedbackPayload,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
    type PageTreeRoot,
    type PageTreeSeparator,
    type SearchClient,
    type SearchDocument,
    type SearchEngine,
    type SearchHeading,
    type SearchHit,
    type SearchQuery,
    type SidebarTab,
    type VersionsConfig,
} from "./types.js";
export {
    hasTypeTableDefaults,
    hasTypeTableDescriptions,
    normalizeTypeTableProperties,
    type TypeTableInput,
    type TypeTableProperty,
    type TypeTableRecord,
} from "./type-table.js";
export {
    extractVersionFromSegments,
    getNormalizedVersions,
    getVersionIds,
    normalizeVersionInfo,
    resolveVersion,
    switchVersionUrl,
    validateVersionsConfig,
    type SwitchVersionUrlOptions,
} from "./versions.js";
