import { existsSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

import {
    buildLlmsFullTxt,
    buildLlmsTxt,
    checkDocsLinks,
    createBuiltinSearchEngine,
    createDocsSource,
    estimateReadingTime,
    extractSearchDocument,
    formatBrokenLinks,
    normalizeBaseUrl,
    type DocsConfig,
    type EditLinkConfig,
    type GitLastUpdatedOptions,
    type I18nConfig,
    type LinkCheckOptions,
    type LlmsOptions,
    type ReadingTimeOptions,
    type SearchEngine,
} from "@pureform-docs/core";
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
import { findDocsConfigFile, loadDocsConfigFile } from "./config-loader.js";
import {
    discoverDocsFiles,
    type DiscoveredDocs,
    type DiscoveredPage,
} from "./discover.js";
import {
    getFsLastModified,
    getGitLastModifiedMap,
    resolveEditUrl,
} from "./git.js";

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
    /** Docs root title (defaults to `"Docs"` or root `meta.json` title). */
    readonly title?: string | undefined;
    /** Optional i18n configuration. */
    readonly i18n?: I18nConfig | undefined;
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
    /** Generate "Edit this page" URLs from each page's relative file path. */
    readonly editLink?: EditLinkConfig | undefined;
    /** Validate internal links and `#heading` anchors at build time. Defaults to `true` (`"warn"`). */
    readonly linkCheck?: boolean | LinkCheckOptions | undefined;
    /** Extra options forwarded to `pureformMdx(...)`, or `false` to disable composing `pureformMdx`. */
    readonly mdx?: false | PureformMdxOptions | undefined;
}

interface ResolvedDocsSettings {
    readonly docsDir: string;
    readonly baseUrl: string;
    readonly title?: string | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly llms: false | LlmsOptions;
    readonly autoIndex: boolean;
    readonly readingTime: false | ReadingTimeOptions;
    readonly lastUpdated: false | Required<GitLastUpdatedOptions>;
    readonly editLink?: EditLinkConfig | undefined;
    readonly linkCheck: false | LinkCheckOptions;
    readonly searchMode: false | "static" | "server" | "both";
    readonly searchEngine: SearchEngine;
    readonly searchStaticFileName: string;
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
    pages: [${pageEntries.join(",\n")}],
    metas: [${metaEntries.join(",\n")}],
});

export const tree = source.getPageTree();
export const pages = source.getPages();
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
        const title = options.title ?? fileConfig.title;
        const i18n = options.i18n ?? fileConfig.i18n;

        const rawLlms = options.llms ?? fileConfig.llms ?? true;
        const llms: false | LlmsOptions =
            rawLlms === false ? false : rawLlms === true ? {} : rawLlms;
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

        const editLink = options.editLink ?? fileConfig.editLink;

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
            ...(title !== undefined ? { title } : {}),
            ...(i18n !== undefined ? { i18n } : {}),
            llms,
            autoIndex,
            readingTime,
            lastUpdated,
            ...(editLink !== undefined ? { editLink } : {}),
            linkCheck,
            searchMode,
            searchEngine,
            searchStaticFileName,
            ...(configFilePath !== undefined ? { configFilePath } : {}),
        };
        return settings;
    };

    const enrichPages = (
        pages: readonly DiscoveredPage[],
        resolved: ResolvedDocsSettings,
    ): readonly DiscoveredPage[] => {
        const gitMap =
            resolved.lastUpdated !== false
                ? getGitLastModifiedMap(resolved.docsDir)
                : undefined;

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

            const editUrl = !isVirtual
                ? resolveEditUrl(page.filePath, resolved.editLink)
                : undefined;

            return {
                ...page,
                ...(readingTime !== undefined ? { readingTime } : {}),
                ...(lastModified !== undefined ? { lastModified } : {}),
                ...(editUrl !== undefined ? { editUrl } : {}),
            };
        });
    };

    const getDiscovered = async (): Promise<{
        readonly discovered: DiscoveredDocs;
        readonly resolved: ResolvedDocsSettings;
    }> => {
        const resolved = await resolveSettings(viteConfig.root);
        if (!cachedDiscovery) {
            const raw = discoverDocsFiles(resolved.docsDir);
            const autoIndexed = buildAutoIndexPages(raw, {
                baseUrl: resolved.baseUrl,
                title: resolved.title,
                i18n: resolved.i18n,
                autoIndex: resolved.autoIndex,
            });
            cachedDiscovery = {
                pages: enrichPages(autoIndexed.pages, resolved),
                metas: raw.metas,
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
                resolved.linkCheck === false ||
                resolved.linkCheck.onBrokenLinks === "ignore"
            ) {
                return;
            }
            const source = buildSourceInstance(discovered, resolved);
            const broken = checkDocsLinks(source, resolved.linkCheck);
            if (broken.length === 0) return;

            const message = `[@pureform-docs/vite] ${formatBrokenLinks(broken)}`;
            if (resolved.linkCheck.onBrokenLinks === "error") {
                this.error(message);
            } else {
                this.warn(message);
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
        },

        async generateBundle() {
            const { discovered, resolved } = await getDiscovered();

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
