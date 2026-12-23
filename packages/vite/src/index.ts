export type { MdxHrefRewriter } from "@pureform-mdx/core";
export { toMdHref } from "@pureform-mdx/core/markdown";
export {
    detectFramework,
    type DetectFrameworkContext,
    type PureformMdxFramework,
    type PureformMdxFrameworkOption,
} from "@pureform-mdx/vite";
export {
    buildAutoIndexPages,
    VIRTUAL_AUTO_INDEX_PREFIX,
    type AutoIndexOptions,
    type AutoIndexResult,
} from "./auto-index.js";
export {
    BUNDLED_TREESITTER_GRAMMARS,
    clearTreeSitterSymbolCache,
    createTreeSitterSymbolVerifier,
    extractTreeSitterSymbols,
    type AstSymbolNode,
    type TreeSitterSymbolVerifierOptions,
} from "./code-cite-treesitter.js";
export { findDocsConfigFile, loadDocsConfigFile } from "./config-loader.js";
export {
    discoverDocsFiles,
    extractTocFromMarkdown,
    type CodeCiteValidateOptions,
    type CodeLinksOptions,
    type DiscoverDocsOptions,
    type DiscoveredDocs,
    type DiscoveredMeta,
    type DiscoveredPage,
} from "./discover.js";
export {
    getFsLastModified,
    getGitLastModifiedMap,
    getGitRepoContext,
    parseGitLogTimestamps,
    resolveEditSource,
    resolveEditUrl,
    type GitRepoContext,
} from "./git.js";
export { renderOgImagePng, type OgRenderInput } from "./og.js";
export {
    pureformDocs,
    VIRTUAL_LLMS_ID,
    VIRTUAL_SEARCH_ID,
    VIRTUAL_SOURCE_ID,
    type PureformDocsSearchOptions,
    type PureformDocsViteOptions,
} from "./plugin.js";
