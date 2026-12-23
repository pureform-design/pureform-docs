import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";

import {
    buildAtomFeed,
    buildLlmsFullTxt,
    buildLlmsTxt,
    buildRssFeed,
    buildSitemapXml,
    checkDocsLinks,
    createBuiltinSearchEngine,
    createDocsSource,
    estimateReadingTime,
    extractCodeCitations,
    extractSearchDocument,
    formatBrokenLinks,
    formatCodeCiteIssues,
    normalizeBaseUrl,
    resolveOgImagePath,
    validateCodeCitations,
    type CodeCiteSymbolVerifier,
    type DocsConfig,
    type EditSourceConfig,
    type FeedConfig,
    type GitLastUpdatedOptions,
    type I18nConfig,
    type LinkCheckOptions,
    type LlmsOptions,
    type OgImageOptions,
    type ReadingTimeOptions,
    type SearchEngine,
    type SitemapOptions,
    type VersionsConfig,
} from "@pureform-docs/core";
import type { MdxHrefRewriter } from "@pureform-mdx/core";
import {
    pureformMdx,
    type PureformMdxFrameworkOption,
    type PureformMdxOptions,
} from "@pureform-mdx/vite";
import type { Plugin, PluginOption, ResolvedConfig, ViteDevServer } from "vite";

import {
    buildAutoIndexPages,
    VIRTUAL_AUTO_INDEX_PREFIX,
} from "./auto-index.js";
import { createTreeSitterSymbolVerifier } from "./code-cite-treesitter.js";
import { findDocsConfigFile, loadDocsConfigFile } from "./config-loader.js";
import {
    discoverDocsFiles,
    type CodeCiteValidateOptions,
    type CodeLinksOptions,
    type DiscoveredDocs,
    type DiscoveredPage,
} from "./discover.js";
import {
    getFsLastModified,
    getGitLastModifiedMap,
    resolveEditSource,
    verifyGitCommit,
} from "./git.js";
import { renderOgImagePng } from "./og.js";

export const VIRTUAL_SOURCE_ID = "virtual:pureform-docs/source";
export const VIRTUAL_SEARCH_ID = "virtual:pureform-docs/search";
export const VIRTUAL_LLMS_ID = "virtual:pureform-docs/llms";

const RESOLVED_SOURCE_ID = `\0${VIRTUAL_SOURCE_ID}`;
const RESOLVED_SEARCH_ID = `\0${VIRTUAL_SEARCH_ID}`;
const RESOLVED_LLMS_ID = `\0${VIRTUAL_LLMS_ID}`;

export interface PureformDocsSearchOptions {
    readonly mode?: "static" | "server" | "both" | undefined;
    readonly engine?: SearchEngine | undefined;
    readonly staticFileName?: string | undefined;
}

export interface PureformDocsViteOptions {
    /**
     * Optional path to a Fumadocs-style config file (e.g. `"docs.config.ts"` exporting `defineDocsConfig(...)`).
     * When omitted and `dir` is not provided inline, `@pureform-docs/vite` auto-discovers `docs.config.{ts,mts,js,mjs}`.
     */
    readonly configFile?: string | undefined;
    /** Root directory containing MDX docs (e.g. `"content/docs"`). Required unless supplied via `docs.config.ts`. */
    readonly dir?: string | undefined;
    /** URL prefix (defaults to `"/docs"`). */
    readonly baseUrl?: string | undefined;
    /** Canonical public site origin used for sitemap, feeds, and absolute OG URLs (e.g. `"https://docs.example.com"`). */
    readonly siteUrl?: string | undefined;
    /** Docs root title (defaults to `"Docs"` or root `meta.json` title). */
    readonly title?: string | undefined;
    /** Optional i18n configuration. */
    readonly i18n?: I18nConfig | undefined;
    /** Optional versioned docs configuration. */
    readonly versions?: VersionsConfig | undefined;
    /**
     * Target UI framework (`"solid" | "react" | "auto"`).
     * Defaults to `"auto"`, which detects Solid or React from Vite's registered
     * plugins and the project's `package.json`. Forwarded to `@pureform-mdx/vite`.
     */
    readonly framework?: PureformMdxFrameworkOption | undefined;
    /** Search index generation options (`"static" | "server" | "both" | false`). Defaults to `true` (`"both"`). */
    readonly search?: boolean | PureformDocsSearchOptions | undefined;
    /** Emit `llms.txt`, `llms-full.txt`, and per-page `.md` files. Defaults to `true`. */
    readonly llms?: boolean | LlmsOptions | undefined;
    /** Auto-generate folder index pages from child frontmatters when no `index.mdx`/`index.md` exists. Defaults to `true`. */
    readonly autoIndex?: boolean | undefined;
    /** Compute build-time reading time estimates for each page. Defaults to `true`. */
    readonly readingTime?: boolean | ReadingTimeOptions | undefined;
    /** Compute git last-updated ISO timestamps for each page at build time. Defaults to `true`. */
    readonly lastUpdated?: boolean | GitLastUpdatedOptions | undefined;
    /** Generate "Edit this page" URLs and provider metadata from each page's relative file path. */
    readonly editSource?: EditSourceConfig | undefined;
    /** @deprecated Use `editSource` instead. */
    readonly editLink?: EditSourceConfig | undefined;
    /** Options for canonical commit-pinned `<CodeCite>` / `code:cite` code links in emitted Markdown. */
    readonly codeLinks?: CodeLinksOptions | undefined;
    /** Validate internal links and `#heading` anchors at build time. Defaults to `true` (`"warn"`). */
    readonly linkCheck?: boolean | LinkCheckOptions | undefined;
    /** Emit `sitemap.xml` at build time (requires `siteUrl` on options or inside `sitemap`). */
    readonly sitemap?: DocsConfig["sitemap"];
    /** Emit `rss.xml` and/or `atom.xml` feeds at build time (requires `siteUrl` on options or inside `feed`). */
    readonly feed?: DocsConfig["feed"];
    /** Generate build-time PNG Open Graph images via Satori + ResVG. Defaults to `false`. */
    readonly og?: boolean | OgImageOptions | undefined;
    /** Extra options forwarded to `pureformMdx(...)`, or `false` to disable composing `pureformMdx`. */
    readonly mdx?: false | PureformMdxOptions | undefined;
    /**
     * Rewrite internal links in emitted Markdown / `llms-full.txt` to `.md` (default `true`),
     * disable rewriting (`false`), or pass a custom `MdxHrefRewriter`.
     */
    readonly rewriteLinksToMd?: boolean | MdxHrefRewriter | undefined;
}

interface ResolvedDocsSettings {
    readonly docsDir: string;
    readonly baseUrl: string;
    readonly siteUrl?: string | undefined;
    readonly title?: string | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly llms: false | LlmsOptions;
    readonly autoIndex: boolean;
    readonly readingTime: false | ReadingTimeOptions;
    readonly lastUpdated: false | Required<GitLastUpdatedOptions>;
    readonly editSource?: EditSourceConfig | undefined;
    readonly linkCheck: false | LinkCheckOptions;
    readonly codeCiteCheck: false | CodeCiteValidateOptions;
    readonly sitemap: false | SitemapOptions;
    readonly feed: false | FeedConfig;
    readonly og: false | OgImageOptions;
    readonly searchMode: false | "static" | "server" | "both";
    readonly searchEngine: SearchEngine;
    readonly searchStaticFileName: string;
    readonly rewriteLinksToMd?: boolean | MdxHrefRewriter | undefined;
    readonly configFilePath?: string | undefined;
}

function toPosixPath(p: string): string {
    return p.split(sep).join("/");
}

function generateSourceModule(
    discovered: DiscoveredDocs,
    settings: ResolvedDocsSettings,
): string {
    const pageEntries = discovered.pages.map((page) => {
        const importPath = JSON.stringify(toPosixPath(page.absolutePath));
        return `{
            filePath: ${JSON.stringify(page.filePath)},
            frontmatter: ${JSON.stringify(page.frontmatter)},
            toc: ${JSON.stringify(page.toc)},
            markdown: ${JSON.stringify(page.markdown)},
            ${page.readingTime !== undefined ? `readingTime: ${JSON.stringify(page.readingTime)},` : ""}
            ${page.lastModified !== undefined ? `lastModified: ${JSON.stringify(page.lastModified)},` : ""}
            ${page.editUrl !== undefined ? `editUrl: ${JSON.stringify(page.editUrl)},` : ""}
            ${page.editSource !== undefined ? `editSource: ${JSON.stringify(page.editSource)},` : ""}
            ${page.ogImage !== undefined ? `ogImage: ${JSON.stringify(page.ogImage)},` : ""}
            load: () => import(${importPath}),
        }`;
    });

    const metaEntries = discovered.metas.map((meta) => {
        return `{
            filePath: ${JSON.stringify(meta.filePath)},
            data: ${JSON.stringify(meta.rawJson)},
        }`;
    });

    return `import { createDocsSource } from "@pureform-docs/core";

export const source = createDocsSource({
    baseUrl: ${JSON.stringify(settings.baseUrl)},
    ${settings.title !== undefined ? `title: ${JSON.stringify(settings.title)},` : ""}
    ${settings.i18n !== undefined ? `i18n: ${JSON.stringify(settings.i18n)},` : ""}
    ${settings.versions !== undefined ? `versions: ${JSON.stringify(settings.versions)},` : ""}
    pages: [${pageEntries.join(",\n")}],
    metas: [${metaEntries.join(",\n")}],
});

export const tree = source.getPageTree();
export const pages = source.getPages();
export const siteUrl = ${settings.siteUrl !== undefined ? JSON.stringify(settings.siteUrl) : "undefined"};
`;
}

function buildSourceInstance(
    discovered: DiscoveredDocs,
    settings: ResolvedDocsSettings,
) {
    return createDocsSource({
        baseUrl: settings.baseUrl,
        ...(settings.title !== undefined ? { title: settings.title } : {}),
        ...(settings.i18n !== undefined ? { i18n: settings.i18n } : {}),
        ...(settings.versions !== undefined
            ? { versions: settings.versions }
            : {}),
        pages: discovered.pages.map((page) => ({
            filePath: page.filePath,
            frontmatter: page.frontmatter,
            toc: page.toc,
            markdown: page.markdown,
            ...(page.readingTime !== undefined
                ? { readingTime: page.readingTime }
                : {}),
            ...(page.lastModified !== undefined
                ? { lastModified: page.lastModified }
                : {}),
            ...(page.editUrl !== undefined ? { editUrl: page.editUrl } : {}),
            ...(page.ogImage !== undefined ? { ogImage: page.ogImage } : {}),
            load: async () => ({}),
        })),
        metas: discovered.metas.map((meta) => ({
            filePath: meta.filePath,
            data: meta.rawJson,
        })),
    });
}

async function generateSearchModule(
    discovered: DiscoveredDocs,
    settings: ResolvedDocsSettings,
): Promise<{ readonly code: string; readonly serialized: unknown }> {
    const source = buildSourceInstance(discovered, settings);
    const languages = source.getLanguages();
    const pages =
        languages.length > 0
            ? languages.flatMap((lang) => source.getPages(lang))
            : source.getPages();

    const documents = pages.map((page) =>
        extractSearchDocument(page, {
            tag: page.slugs[0],
        }),
    );

    if (settings.searchMode === false) {
        return {
            code: `export const documents = [];\nexport const serializedIndex = null;\n`,
            serialized: null,
        };
    }

    await settings.searchEngine.index(documents);
    const serialized = await settings.searchEngine.serialize();

    return {
        code: `export const documents = ${JSON.stringify(documents)};\nexport const serializedIndex = ${JSON.stringify(serialized)};\n`,
        serialized,
    };
}

function generateLlmsArtifacts(
    discovered: DiscoveredDocs,
    settings: ResolvedDocsSettings,
): {
    readonly llmsTxt: string;
    readonly llmsFullTxt: string;
    readonly markdownBySlug: Readonly<Record<string, string>>;
    readonly code: string;
} {
    const source = buildSourceInstance(discovered, settings);
    const llmsOpts = settings.llms === false ? {} : settings.llms;
    const llmsTxt = buildLlmsTxt(source, llmsOpts);
    const llmsFullTxt = buildLlmsFullTxt(source, llmsOpts);

    const markdownBySlug: Record<string, string> = {};
    for (const page of source.getPages()) {
        const key = page.url.replace(/^\/+/, "") || "index";
        markdownBySlug[key] =
            page.markdown ??
            `# ${page.data.title}\n\n${page.data.description ?? ""}\n`;
    }

    const code = `export const llmsTxt = ${JSON.stringify(llmsTxt)};
export const llmsFullTxt = ${JSON.stringify(llmsFullTxt)};
export const markdownBySlug = ${JSON.stringify(markdownBySlug)};
`;

    return { llmsTxt, llmsFullTxt, markdownBySlug, code };
}

export function pureformDocs(
    options: PureformDocsViteOptions = {},
): PluginOption[] {
    let viteConfig: ResolvedConfig;
    let settings: ResolvedDocsSettings | undefined;
    let cachedDiscovery: DiscoveredDocs | undefined;
    let cachedAutoIndexModules: ReadonlyMap<string, string> = new Map();
    const codeCiteFileCache = new Map<
        string,
        {
            readonly mtimeMs: number;
            readonly size: number;
            readonly content: string;
        }
    >();
    const codeCiteCommitCache = new Map<string, boolean>();

    const resolveSettings = async (
        root: string,
    ): Promise<ResolvedDocsSettings> => {
        if (settings) return settings;

        const configFilePath = findDocsConfigFile(root, options.configFile);
        const fileConfig: Partial<DocsConfig> = configFilePath
            ? await loadDocsConfigFile(configFilePath)
            : {};

        const rawDir = options.dir ?? fileConfig.dir;
        if (!rawDir) {
            throw new Error(
                "[@pureform-docs/vite] Missing docs directory. Pass `dir` to `pureformDocs({ dir: 'content/docs' })` or export `dir` from `docs.config.ts`.",
            );
        }

        const docsDir = isAbsolute(rawDir) ? rawDir : resolve(root, rawDir);
        if (!existsSync(docsDir)) {
            throw new Error(
                `[@pureform-docs/vite] Docs directory does not exist: ${docsDir}`,
            );
        }

        const baseUrl =
            normalizeBaseUrl(
                options.baseUrl ?? fileConfig.baseUrl ?? "/docs",
            ) || "/docs";
        const siteUrl = options.siteUrl ?? fileConfig.siteUrl;
        const title = options.title ?? fileConfig.title;
        const i18n = options.i18n ?? fileConfig.i18n;
        const versions = options.versions ?? fileConfig.versions;

        const rawLlms = options.llms ?? fileConfig.llms ?? true;
        const llms: false | LlmsOptions =
            rawLlms === false
                ? false
                : rawLlms === true
                  ? siteUrl !== undefined
                      ? { siteUrl }
                      : {}
                  : {
                        ...(siteUrl !== undefined ? { siteUrl } : {}),
                        ...rawLlms,
                    };
        const autoIndex = options.autoIndex ?? fileConfig.autoIndex ?? true;

        const rawReadingTime =
            options.readingTime ?? fileConfig.readingTime ?? true;
        const readingTime: false | ReadingTimeOptions =
            rawReadingTime === false
                ? false
                : rawReadingTime === true
                  ? {}
                  : rawReadingTime;

        const rawLastUpdated =
            options.lastUpdated ?? fileConfig.lastUpdated ?? true;
        const lastUpdated: false | Required<GitLastUpdatedOptions> =
            rawLastUpdated === false
                ? false
                : rawLastUpdated === true
                  ? { enabled: true, fallbackToFsMtime: false }
                  : rawLastUpdated.enabled === false
                    ? false
                    : {
                          enabled: true,
                          fallbackToFsMtime:
                              rawLastUpdated.fallbackToFsMtime ?? false,
                      };

        const editSource =
            options.editSource ??
            options.editLink ??
            fileConfig.editSource ??
            fileConfig.editLink;

        const rawLinkCheck = options.linkCheck ?? fileConfig.linkCheck ?? true;
        const linkCheck: false | LinkCheckOptions =
            rawLinkCheck === false
                ? false
                : rawLinkCheck === true
                  ? { onBrokenLinks: "warn" }
                  : {
                        onBrokenLinks: rawLinkCheck.onBrokenLinks ?? "warn",
                        ...(rawLinkCheck.ignore !== undefined
                            ? { ignore: rawLinkCheck.ignore }
                            : {}),
                    };

        const rawCodeCiteCheck = options.codeLinks?.validate ?? true;
        const codeCiteCheck: false | CodeCiteValidateOptions =
            rawCodeCiteCheck === false
                ? false
                : rawCodeCiteCheck === true
                  ? { onInvalidCite: "warn" }
                  : {
                        onInvalidCite: rawCodeCiteCheck.onInvalidCite ?? "warn",
                        ...(rawCodeCiteCheck.checkPaths !== undefined
                            ? { checkPaths: rawCodeCiteCheck.checkPaths }
                            : {}),
                        ...(rawCodeCiteCheck.checkLines !== undefined
                            ? { checkLines: rawCodeCiteCheck.checkLines }
                            : {}),
                        ...(rawCodeCiteCheck.checkSymbols !== undefined
                            ? { checkSymbols: rawCodeCiteCheck.checkSymbols }
                            : {}),
                        ...(rawCodeCiteCheck.symbolMode !== undefined
                            ? { symbolMode: rawCodeCiteCheck.symbolMode }
                            : {}),
                        ...(rawCodeCiteCheck.verifySymbol !== undefined
                            ? { verifySymbol: rawCodeCiteCheck.verifySymbol }
                            : {}),
                        ...(rawCodeCiteCheck.grammars !== undefined
                            ? { grammars: rawCodeCiteCheck.grammars }
                            : {}),
                        ...(rawCodeCiteCheck.checkCommits !== undefined
                            ? { checkCommits: rawCodeCiteCheck.checkCommits }
                            : {}),
                        ...(rawCodeCiteCheck.ignore !== undefined
                            ? { ignore: rawCodeCiteCheck.ignore }
                            : {}),
                    };

        const rawSitemap = options.sitemap ?? fileConfig.sitemap ?? false;
        const sitemapSiteUrl =
            typeof rawSitemap === "object"
                ? (rawSitemap.siteUrl ?? siteUrl)
                : siteUrl;
        const sitemap: false | SitemapOptions =
            rawSitemap === false || !sitemapSiteUrl
                ? false
                : rawSitemap === true
                  ? { siteUrl: sitemapSiteUrl }
                  : { ...rawSitemap, siteUrl: sitemapSiteUrl };

        const rawFeed = options.feed ?? fileConfig.feed ?? false;
        const feedSiteUrl =
            typeof rawFeed === "object"
                ? (rawFeed.siteUrl ?? siteUrl)
                : siteUrl;
        const feed: false | FeedConfig =
            rawFeed === false || !feedSiteUrl
                ? false
                : rawFeed === true
                  ? {
                        siteUrl: feedSiteUrl,
                        ...(title !== undefined ? { title } : {}),
                        rss: true,
                        atom: true,
                    }
                  : {
                        ...(title !== undefined ? { title } : {}),
                        rss: true,
                        atom: true,
                        ...rawFeed,
                        siteUrl: feedSiteUrl,
                    };

        const rawOg = options.og ?? fileConfig.og ?? false;
        const og: false | OgImageOptions =
            rawOg === false
                ? false
                : rawOg === true
                  ? title !== undefined
                      ? { siteName: title }
                      : {}
                  : {
                        ...(title !== undefined ? { siteName: title } : {}),
                        ...rawOg,
                    };

        const rawSearch = options.search ?? true;
        const searchMode: false | "static" | "server" | "both" =
            rawSearch === false
                ? false
                : rawSearch === true
                  ? "both"
                  : (rawSearch.mode ?? "both");
        const searchEngine =
            typeof rawSearch === "object" && rawSearch.engine
                ? rawSearch.engine
                : createBuiltinSearchEngine();
        const searchStaticFileName =
            typeof rawSearch === "object" && rawSearch.staticFileName
                ? rawSearch.staticFileName
                : "pureform-docs-search.json";

        settings = {
            docsDir,
            baseUrl,
            ...(siteUrl !== undefined ? { siteUrl } : {}),
            ...(title !== undefined ? { title } : {}),
            ...(i18n !== undefined ? { i18n } : {}),
            ...(versions !== undefined ? { versions } : {}),
            llms,
            autoIndex,
            readingTime,
            lastUpdated,
            ...(editSource !== undefined ? { editSource } : {}),
            linkCheck,
            codeCiteCheck,
            sitemap,
            feed,
            og,
            searchMode,
            searchEngine,
            searchStaticFileName,
            ...(options.rewriteLinksToMd !== undefined
                ? { rewriteLinksToMd: options.rewriteLinksToMd }
                : {}),
            ...(configFilePath !== undefined ? { configFilePath } : {}),
        };
        return settings;
    };

    const enrichPages = (
        pages: readonly DiscoveredPage[],
        metas: DiscoveredDocs["metas"],
        resolved: ResolvedDocsSettings,
    ): readonly DiscoveredPage[] => {
        const gitMap =
            resolved.lastUpdated !== false
                ? getGitLastModifiedMap(resolved.docsDir)
                : undefined;

        let urlByFilePath: Map<string, string> | undefined;
        if (resolved.og !== false) {
            const tempSource = buildSourceInstance({ pages, metas }, resolved);
            urlByFilePath = new Map<string, string>();
            for (const lang of tempSource.getLanguages()) {
                for (const page of tempSource.getPages(lang)) {
                    urlByFilePath.set(page.filePath, page.url);
                }
            }
            if (urlByFilePath.size === 0) {
                for (const page of tempSource.getPages()) {
                    urlByFilePath.set(page.filePath, page.url);
                }
            }
        }

        return pages.map((page) => {
            const isVirtual = page.absolutePath.startsWith(
                VIRTUAL_AUTO_INDEX_PREFIX,
            );

            const readingTime =
                resolved.readingTime !== false
                    ? estimateReadingTime(page.markdown, resolved.readingTime)
                    : undefined;

            let lastModified: string | undefined;
            if (!isVirtual && resolved.lastUpdated !== false) {
                lastModified = gitMap?.get(page.filePath);
                if (!lastModified && resolved.lastUpdated.fallbackToFsMtime) {
                    lastModified = getFsLastModified(page.absolutePath);
                }
            }

            const editSource = !isVirtual
                ? resolveEditSource(page.filePath, resolved.editSource)
                : undefined;
            const editUrl = editSource?.url;

            let ogImage: string | undefined;
            if (resolved.og !== false && urlByFilePath) {
                const pageUrl = urlByFilePath.get(page.filePath);
                if (pageUrl) {
                    ogImage = resolveOgImagePath(
                        pageUrl,
                        resolved.og.outputDir,
                    );
                }
            }

            return {
                ...page,
                ...(readingTime !== undefined ? { readingTime } : {}),
                ...(lastModified !== undefined ? { lastModified } : {}),
                ...(editUrl !== undefined ? { editUrl } : {}),
                ...(editSource !== undefined ? { editSource } : {}),
                ...(ogImage !== undefined ? { ogImage } : {}),
            };
        });
    };

    const getDiscovered = async (): Promise<{
        readonly discovered: DiscoveredDocs;
        readonly resolved: ResolvedDocsSettings;
    }> => {
        const resolved = await resolveSettings(viteConfig.root);
        if (!cachedDiscovery) {
            const raw = discoverDocsFiles(resolved.docsDir, {
                rewriteLinksToMd: resolved.rewriteLinksToMd,
                editSource: resolved.editSource,
                codeLinks: options.codeLinks,
            });
            const autoIndexed = buildAutoIndexPages(raw, {
                baseUrl: resolved.baseUrl,
                title: resolved.title,
                i18n: resolved.i18n,
                versions: resolved.versions,
                autoIndex: resolved.autoIndex,
            });
            cachedDiscovery = {
                pages: enrichPages(autoIndexed.pages, raw.metas, resolved),
                metas: raw.metas,
                ...(raw.repoRoot ? { repoRoot: raw.repoRoot } : {}),
            };
            cachedAutoIndexModules = autoIndexed.virtualModules;
        }
        return { discovered: cachedDiscovery, resolved };
    };

    const invalidateVirtualModules = (server: ViteDevServer) => {
        const autoIndexIds = [...cachedAutoIndexModules.keys()];
        cachedDiscovery = undefined;
        cachedAutoIndexModules = new Map();
        settings = undefined;
        for (const id of [
            RESOLVED_SOURCE_ID,
            RESOLVED_SEARCH_ID,
            RESOLVED_LLMS_ID,
            ...autoIndexIds,
        ]) {
            const mod = server.moduleGraph.getModuleById(id);
            if (mod) {
                server.moduleGraph.invalidateModule(mod);
            }
        }
        server.ws.send({ type: "full-reload", path: "*" });
    };

    const docsPlugin: Plugin = {
        name: "@pureform-docs/vite",
        enforce: "pre",

        async configResolved(config) {
            viteConfig = config;
            await resolveSettings(config.root);
        },

        async buildStart() {
            const { discovered, resolved } = await getDiscovered();
            if (
                resolved.linkCheck !== false &&
                resolved.linkCheck.onBrokenLinks !== "ignore"
            ) {
                const source = buildSourceInstance(discovered, resolved);
                const broken = checkDocsLinks(source, resolved.linkCheck);
                if (broken.length > 0) {
                    const message = `[@pureform-docs/vite] ${formatBrokenLinks(broken)}`;
                    if (resolved.linkCheck.onBrokenLinks === "error") {
                        this.error(message);
                    } else {
                        this.warn(message);
                    }
                }
            }

            if (
                resolved.codeCiteCheck !== false &&
                resolved.codeCiteCheck.onInvalidCite !== "ignore"
            ) {
                const rootDir =
                    discovered.repoRoot ?? viteConfig?.root ?? resolved.docsDir;
                const resolvedRoot = resolve(rootDir);
                const pageInputs = discovered.pages.flatMap((page) =>
                    page.rawSource !== undefined
                        ? [
                              {
                                  filePath: page.filePath,
                                  pageRepoPath: page.pageRepoPath,
                                  rawSource: page.rawSource,
                              },
                          ]
                        : [],
                );

                let astVerifier: CodeCiteSymbolVerifier | undefined;
                if (
                    resolved.codeCiteCheck.checkSymbols !== false &&
                    resolved.codeCiteCheck.symbolMode !== "lexical" &&
                    !resolved.codeCiteCheck.verifySymbol
                ) {
                    const citedExts = new Set<string>();
                    for (const page of pageInputs) {
                        for (const cite of extractCodeCitations(
                            page.rawSource,
                            page.pageRepoPath,
                        )) {
                            if (
                                cite.props.symbol?.trim() &&
                                cite.canonicalPath
                            ) {
                                const ext = extname(cite.canonicalPath);
                                if (ext) citedExts.add(ext);
                            }
                        }
                    }
                    if (citedExts.size > 0) {
                        astVerifier = await createTreeSitterSymbolVerifier({
                            extensions: Array.from(citedExts),
                            ...(resolved.codeCiteCheck.grammars !== undefined
                                ? { grammars: resolved.codeCiteCheck.grammars }
                                : {}),
                        });
                    }
                }

                const issues = validateCodeCitations(
                    pageInputs,
                    {
                        readFile(canonicalRepoPath) {
                            const fullPath = resolve(
                                resolvedRoot,
                                canonicalRepoPath,
                            );
                            if (
                                fullPath !== resolvedRoot &&
                                !fullPath.startsWith(`${resolvedRoot}${sep}`)
                            ) {
                                return undefined;
                            }
                            try {
                                const stats = statSync(fullPath);
                                if (!stats.isFile()) {
                                    codeCiteFileCache.delete(fullPath);
                                    return undefined;
                                }
                                const cached = codeCiteFileCache.get(fullPath);
                                if (
                                    cached &&
                                    cached.mtimeMs === stats.mtimeMs &&
                                    cached.size === stats.size
                                ) {
                                    return cached.content;
                                }
                                const content = readFileSync(fullPath, "utf8");
                                codeCiteFileCache.set(fullPath, {
                                    mtimeMs: stats.mtimeMs,
                                    size: stats.size,
                                    content,
                                });
                                return content;
                            } catch {
                                codeCiteFileCache.delete(fullPath);
                                return undefined;
                            }
                        },
                        verifyCommit(ref) {
                            const key = `${resolvedRoot}\0${ref}`;
                            const cached = codeCiteCommitCache.get(key);
                            if (cached !== undefined) return cached;
                            const valid = verifyGitCommit(resolvedRoot, ref);
                            codeCiteCommitCache.set(key, valid);
                            return valid;
                        },
                        ...(astVerifier ? { verifySymbol: astVerifier } : {}),
                    },
                    resolved.codeCiteCheck,
                );
                if (issues.length > 0) {
                    const message = `[@pureform-docs/vite] ${formatCodeCiteIssues(issues)}`;
                    if (resolved.codeCiteCheck.onInvalidCite === "error") {
                        this.error(message);
                    } else {
                        this.warn(message);
                    }
                }
            }
        },

        resolveId(id) {
            if (id === VIRTUAL_SOURCE_ID) return RESOLVED_SOURCE_ID;
            if (id === VIRTUAL_SEARCH_ID) return RESOLVED_SEARCH_ID;
            if (id === VIRTUAL_LLMS_ID) return RESOLVED_LLMS_ID;
            if (id.startsWith(VIRTUAL_AUTO_INDEX_PREFIX)) return id;
            return null;
        },

        async load(id) {
            if (id.startsWith(VIRTUAL_AUTO_INDEX_PREFIX)) {
                await getDiscovered();
                return cachedAutoIndexModules.get(id) ?? null;
            }

            if (
                id !== RESOLVED_SOURCE_ID &&
                id !== RESOLVED_SEARCH_ID &&
                id !== RESOLVED_LLMS_ID
            ) {
                return null;
            }

            const { discovered, resolved } = await getDiscovered();

            if (id === RESOLVED_SOURCE_ID) {
                return generateSourceModule(discovered, resolved);
            }

            if (id === RESOLVED_SEARCH_ID) {
                const { code } = await generateSearchModule(
                    discovered,
                    resolved,
                );
                return code;
            }

            if (id === RESOLVED_LLMS_ID) {
                return generateLlmsArtifacts(discovered, resolved).code;
            }

            return null;
        },

        configureServer(server) {
            const handleFileChange = (filePath: string) => {
                if (!settings) return;
                const relToDocs = relative(settings.docsDir, filePath);
                const isInsideDocs =
                    relToDocs !== "" && !relToDocs.startsWith("..");
                const isConfigFile =
                    settings.configFilePath !== undefined &&
                    resolve(filePath) === resolve(settings.configFilePath);

                if (
                    isConfigFile ||
                    (isInsideDocs &&
                        (/\.(mdx|md)$/i.test(filePath) ||
                            /(?:^|[\\/])meta\.json$/i.test(filePath)))
                ) {
                    invalidateVirtualModules(server);
                }
            };

            if (settings) {
                server.watcher.add(settings.docsDir);
                if (settings.configFilePath) {
                    server.watcher.add(settings.configFilePath);
                }
            }

            server.watcher.on("add", handleFileChange);
            server.watcher.on("unlink", handleFileChange);
            server.watcher.on("change", handleFileChange);

            server.middlewares.use(async (req, res, next) => {
                if (req.method !== "GET" && req.method !== "HEAD") {
                    next();
                    return;
                }
                const pathname = (req.url ?? "/").split("?")[0] ?? "/";
                const { discovered, resolved } = await getDiscovered();

                if (resolved.sitemap !== false && pathname === "/sitemap.xml") {
                    const source = buildSourceInstance(discovered, resolved);
                    const xml = buildSitemapXml(source, resolved.sitemap);
                    res.statusCode = 200;
                    res.setHeader(
                        "content-type",
                        "application/xml; charset=utf-8",
                    );
                    res.end(xml);
                    return;
                }

                if (
                    resolved.feed !== false &&
                    resolved.feed.rss !== false &&
                    pathname === "/rss.xml"
                ) {
                    const source = buildSourceInstance(discovered, resolved);
                    const xml = buildRssFeed(source, resolved.feed);
                    res.statusCode = 200;
                    res.setHeader(
                        "content-type",
                        "application/rss+xml; charset=utf-8",
                    );
                    res.end(xml);
                    return;
                }

                if (
                    resolved.feed !== false &&
                    resolved.feed.atom !== false &&
                    pathname === "/atom.xml"
                ) {
                    const source = buildSourceInstance(discovered, resolved);
                    const xml = buildAtomFeed(source, resolved.feed);
                    res.statusCode = 200;
                    res.setHeader(
                        "content-type",
                        "application/atom+xml; charset=utf-8",
                    );
                    res.end(xml);
                    return;
                }

                if (resolved.og !== false && pathname.endsWith(".png")) {
                    const cleanDir =
                        (resolved.og.outputDir ?? "og").replace(
                            /^\/+|\/+$/g,
                            "",
                        ) || "og";
                    if (pathname.startsWith(`/${cleanDir}/`)) {
                        const source = buildSourceInstance(
                            discovered,
                            resolved,
                        );
                        const allPages = source
                            .getLanguages()
                            .flatMap((lang) => source.getPages(lang));
                        const pages =
                            allPages.length > 0 ? allPages : source.getPages();
                        const match = pages.find(
                            (page) => page.ogImage === pathname,
                        );
                        if (match) {
                            const png = await renderOgImagePng(
                                {
                                    title: match.data.title,
                                    description: match.data.description,
                                    section: match.slugs[0],
                                    url: resolved.siteUrl
                                        ? `${resolved.siteUrl.replace(/\/+$/, "")}${match.url}`
                                        : match.url,
                                },
                                resolved.og,
                            );
                            res.statusCode = 200;
                            res.setHeader("content-type", "image/png");
                            res.end(png);
                            return;
                        }
                    }
                }

                next();
            });
        },

        async generateBundle() {
            const { discovered, resolved } = await getDiscovered();
            const source = buildSourceInstance(discovered, resolved);

            if (resolved.llms !== false) {
                const { llmsTxt, llmsFullTxt, markdownBySlug } =
                    generateLlmsArtifacts(discovered, resolved);

                this.emitFile({
                    type: "asset",
                    fileName: "llms.txt",
                    source: llmsTxt,
                });
                this.emitFile({
                    type: "asset",
                    fileName: "llms-full.txt",
                    source: llmsFullTxt,
                });
                for (const [slug, md] of Object.entries(markdownBySlug)) {
                    this.emitFile({
                        type: "asset",
                        fileName: `${slug}.md`,
                        source: md,
                    });
                }
            }

            if (resolved.sitemap !== false) {
                this.emitFile({
                    type: "asset",
                    fileName: "sitemap.xml",
                    source: buildSitemapXml(source, resolved.sitemap),
                });
            }

            if (resolved.feed !== false) {
                if (resolved.feed.rss !== false) {
                    this.emitFile({
                        type: "asset",
                        fileName: "rss.xml",
                        source: buildRssFeed(source, resolved.feed),
                    });
                }
                if (resolved.feed.atom !== false) {
                    this.emitFile({
                        type: "asset",
                        fileName: "atom.xml",
                        source: buildAtomFeed(source, resolved.feed),
                    });
                }
            }

            if (resolved.og !== false) {
                const languages = source.getLanguages();
                const allPages =
                    languages.length > 0
                        ? languages.flatMap((lang) => source.getPages(lang))
                        : source.getPages();
                const seenFiles = new Set<string>();

                for (const page of allPages) {
                    if (
                        !page.ogImage ||
                        /^https?:\/\//i.test(page.ogImage) ||
                        page.data.ogImage === false
                    ) {
                        continue;
                    }
                    const fileName = page.ogImage.replace(/^\/+/, "");
                    if (!fileName || seenFiles.has(fileName)) continue;
                    seenFiles.add(fileName);

                    const png = await renderOgImagePng(
                        {
                            title: page.data.title,
                            description: page.data.description,
                            section: page.slugs[0],
                            url: resolved.siteUrl
                                ? `${resolved.siteUrl.replace(/\/+$/, "")}${page.url}`
                                : page.url,
                        },
                        resolved.og,
                    );
                    this.emitFile({
                        type: "asset",
                        fileName,
                        source: png,
                    });
                }
            }

            if (
                resolved.searchMode === "static" ||
                resolved.searchMode === "both"
            ) {
                const { serialized } = await generateSearchModule(
                    discovered,
                    resolved,
                );
                this.emitFile({
                    type: "asset",
                    fileName: resolved.searchStaticFileName,
                    source: JSON.stringify(serialized),
                });
            }
        },
    };

    const plugins: PluginOption[] = [docsPlugin];
    if (options.mdx !== false) {
        const framework = options.mdx?.framework ?? options.framework ?? "auto";
        plugins.push(
            pureformMdx({
                syntaxHighlighting: true,
                ...options.mdx,
                framework,
            }),
        );
    }

    return plugins;
}
