import {
    buildPageUrl,
    extractLocaleFromSegments,
    normalizeBaseUrl,
    resolveLocale,
    validateI18nConfig,
} from "./i18n.js";
import { buildPageTree } from "./page-tree.js";
import { parseFrontmatter, parseMetaJson } from "./schemas.js";
import {
    DocsSourceError,
    type DocsPage,
    type DocsSource,
    type DocsSourceInput,
    type MetaJson,
    type PageTreeRoot,
} from "./types.js";
import {
    extractVersionFromSegments,
    getNormalizedVersions,
    getVersionIds,
    resolveVersion,
    validateVersionsConfig,
} from "./versions.js";

function normalizeFilePath(filePath: string): string {
    return filePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

function filePathToSegments(filePath: string): readonly string[] {
    const normalized = normalizeFilePath(filePath);
    const withoutExt = normalized.replace(/\.(mdx?|md)$/i, "");
    const parts = withoutExt.split("/").filter(Boolean);
    if (parts.at(-1)?.toLowerCase() === "index") {
        return parts.slice(0, -1);
    }
    return parts;
}

function metaPathToDirSegments(filePath: string): readonly string[] {
    const normalized = normalizeFilePath(filePath);
    const withoutFile = normalized.replace(/(?:^|\/)meta\.json$/i, "");
    return withoutFile ? withoutFile.split("/").filter(Boolean) : [];
}

function slugKey(slugs: readonly string[]): string {
    return slugs.join("/");
}

function bucketKey(localeKey: string, versionKey: string): string {
    return `${localeKey}::${versionKey}`;
}

export function createDocsSource<TModule = unknown>(
    input: DocsSourceInput<TModule>,
): DocsSource<TModule> {
    const baseUrl = normalizeBaseUrl(input.baseUrl ?? "/docs") || "/docs";
    const i18n = input.i18n;
    if (i18n) {
        validateI18nConfig(i18n);
    }
    const versions = input.versions;
    if (versions) {
        validateVersionsConfig(versions);
    }

    const defaultLang = i18n?.defaultLanguage ?? "__default__";
    const defaultVer = versions?.defaultVersion ?? "__default__";
    const pagesByBucket = new Map<string, Map<string, DocsPage<TModule>>>();
    const metasByBucket = new Map<string, Map<string, MetaJson>>();

    const getBucketPages = (key: string) => {
        let map = pagesByBucket.get(key);
        if (!map) {
            map = new Map();
            pagesByBucket.set(key, map);
        }
        return map;
    };

    const getBucketMetas = (key: string) => {
        let map = metasByBucket.get(key);
        if (!map) {
            map = new Map();
            metasByBucket.set(key, map);
        }
        return map;
    };

    for (const rawPage of input.pages) {
        const normalizedPath = normalizeFilePath(rawPage.filePath);
        const rawSegments = filePathToSegments(normalizedPath);
        const { locale, rest: afterLocale } = extractLocaleFromSegments(
            rawSegments,
            i18n,
        );
        const { version, rest: slugs } = extractVersionFromSegments(
            afterLocale,
            versions,
        );
        const localeKey = locale ?? defaultLang;
        const versionKey = version ?? defaultVer;
        const key = slugKey(slugs);
        const bucket = getBucketPages(bucketKey(localeKey, versionKey));

        const existing = bucket.get(key);
        if (existing) {
            throw new DocsSourceError(
                "DUPLICATE_SLUG",
                `Duplicate docs slug "${key || "/"}" from "${existing.filePath}" and "${normalizedPath}"`,
                normalizedPath,
            );
        }

        const fallbackSlug =
            slugs.at(-1) ??
            normalizedPath
                .split("/")
                .at(-1)
                ?.replace(/\.(mdx?|md)$/i, "") ??
            "index";

        const data = parseFrontmatter(
            rawPage.frontmatter,
            normalizedPath,
            fallbackSlug,
        );

        const url = buildPageUrl(
            baseUrl,
            slugs,
            locale,
            i18n,
            version,
            versions,
        );

        const lastModified = data.lastModified ?? rawPage.lastModified;
        const editUrl =
            data.editUrl === false
                ? undefined
                : (data.editUrl ?? rawPage.editSource?.url ?? rawPage.editUrl);
        const editSource =
            data.editUrl === false
                ? undefined
                : typeof data.editUrl === "string"
                  ? {
                        ...(rawPage.editSource ?? {}),
                        url: data.editUrl,
                    }
                  : (rawPage.editSource ??
                    (editUrl !== undefined ? { url: editUrl } : undefined));
        const ogImage =
            data.ogImage === false
                ? undefined
                : (data.ogImage ?? rawPage.ogImage);
        const readingTime =
            data.readingTime === false
                ? undefined
                : typeof data.readingTime === "number"
                  ? {
                        minutes: data.readingTime,
                        words: rawPage.readingTime?.words ?? 0,
                    }
                  : rawPage.readingTime;

        bucket.set(key, {
            slugs,
            url,
            ...(locale !== undefined ? { locale } : {}),
            ...(version !== undefined ? { version } : {}),
            filePath: normalizedPath,
            data,
            toc: rawPage.toc ?? [],
            load: rawPage.load,
            ...(rawPage.markdown !== undefined
                ? { markdown: rawPage.markdown }
                : {}),
            ...(readingTime !== undefined ? { readingTime } : {}),
            ...(lastModified !== undefined ? { lastModified } : {}),
            ...(editUrl !== undefined ? { editUrl } : {}),
            ...(editSource !== undefined ? { editSource } : {}),
            ...(ogImage !== undefined ? { ogImage } : {}),
        });
    }

    for (const rawMeta of input.metas ?? []) {
        const normalizedPath = normalizeFilePath(rawMeta.filePath);
        const parsed = parseMetaJson(rawMeta.data, normalizedPath);
        const dirSegments = metaPathToDirSegments(normalizedPath);
        const { locale, rest: afterLocale } = extractLocaleFromSegments(
            dirSegments,
            i18n,
        );
        const { version, rest } = extractVersionFromSegments(
            afterLocale,
            versions,
        );
        const localeKey = locale ?? defaultLang;
        const versionKey = version ?? defaultVer;
        getBucketMetas(bucketKey(localeKey, versionKey)).set(
            rest.join("/"),
            parsed,
        );
    }

    const fallbackLang =
        i18n === undefined
            ? undefined
            : i18n.fallbackLanguage === false
              ? undefined
              : (i18n.fallbackLanguage ?? i18n.defaultLanguage);

    const treeCache = new Map<string, PageTreeRoot>();

    const getMergedPages = (
        localeKey: string,
        versionKey: string,
    ): readonly DocsPage<TModule>[] => {
        const primary = pagesByBucket.get(bucketKey(localeKey, versionKey));
        if (!fallbackLang || localeKey === fallbackLang) {
            return primary ? [...primary.values()] : [];
        }
        const fallback = pagesByBucket.get(bucketKey(fallbackLang, versionKey));
        if (!fallback) {
            return primary ? [...primary.values()] : [];
        }
        const merged = new Map<string, DocsPage<TModule>>();
        for (const [key, page] of fallback.entries()) {
            merged.set(key, {
                ...page,
                locale: localeKey,
                url: buildPageUrl(
                    baseUrl,
                    page.slugs,
                    localeKey,
                    i18n,
                    versions ? versionKey : undefined,
                    versions,
                ),
            });
        }
        if (primary) {
            for (const [key, page] of primary.entries()) {
                merged.set(key, page);
            }
        }
        return [...merged.values()];
    };

    const getMergedMetas = (
        localeKey: string,
        versionKey: string,
    ): ReadonlyMap<string, MetaJson> => {
        const primary = metasByBucket.get(bucketKey(localeKey, versionKey));
        if (!fallbackLang || localeKey === fallbackLang) {
            return primary ?? new Map();
        }
        const fallback = metasByBucket.get(bucketKey(fallbackLang, versionKey));
        const merged = new Map<string, MetaJson>(fallback ?? []);
        if (primary) {
            for (const [key, meta] of primary.entries()) {
                merged.set(key, meta);
            }
        }
        return merged;
    };

    return {
        baseUrl,
        ...(i18n ? { i18n } : {}),
        ...(versions ? { versions } : {}),
        getPage(slugs = [], locale, version) {
            const resolvedLocale = resolveLocale(locale, i18n) ?? defaultLang;
            const resolvedVersion =
                resolveVersion(version, versions) ?? defaultVer;
            const cleanSlugs = slugs.filter(Boolean);
            const key = slugKey(cleanSlugs);
            const exact = pagesByBucket
                .get(bucketKey(resolvedLocale, resolvedVersion))
                ?.get(key);
            if (exact) return exact;
            if (fallbackLang && resolvedLocale !== fallbackLang) {
                const fb = pagesByBucket
                    .get(bucketKey(fallbackLang, resolvedVersion))
                    ?.get(key);
                if (fb) {
                    return {
                        ...fb,
                        locale: resolvedLocale,
                        url: buildPageUrl(
                            baseUrl,
                            fb.slugs,
                            resolvedLocale,
                            i18n,
                            versions ? resolvedVersion : undefined,
                            versions,
                        ),
                    };
                }
            }
            return undefined;
        },
        getPages(locale, version) {
            const resolvedLocale = resolveLocale(locale, i18n) ?? defaultLang;
            const resolvedVersion =
                resolveVersion(version, versions) ?? defaultVer;
            return getMergedPages(resolvedLocale, resolvedVersion);
        },
        getPageTree(locale, version) {
            const resolvedLocale = resolveLocale(locale, i18n) ?? defaultLang;
            const resolvedVersion =
                resolveVersion(version, versions) ?? defaultVer;
            const cacheKey = bucketKey(resolvedLocale, resolvedVersion);
            let cached = treeCache.get(cacheKey);
            if (!cached) {
                cached = buildPageTree(
                    getMergedPages(resolvedLocale, resolvedVersion),
                    getMergedMetas(resolvedLocale, resolvedVersion),
                    { rootName: input.title },
                );
                treeCache.set(cacheKey, cached);
            }
            return cached;
        },
        getLanguages() {
            return i18n ? [...i18n.languages] : [];
        },
        getVersions() {
            return getNormalizedVersions(versions);
        },
        generateParams() {
            const langList = i18n ? i18n.languages : [defaultLang];
            const versionList = versions
                ? getVersionIds(versions)
                : [defaultVer];
            const params: {
                readonly slug: readonly string[];
                readonly lang?: string | undefined;
                readonly version?: string | undefined;
            }[] = [];
            for (const lang of langList) {
                for (const ver of versionList) {
                    for (const page of getMergedPages(lang, ver)) {
                        params.push({
                            slug: page.slugs,
                            ...(i18n ? { lang } : {}),
                            ...(versions ? { version: ver } : {}),
                        });
                    }
                }
            }
            return params;
        },
    };
}
