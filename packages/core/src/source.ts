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

export function createDocsSource<TModule = unknown>(
    input: DocsSourceInput<TModule>,
): DocsSource<TModule> {
    const baseUrl = normalizeBaseUrl(input.baseUrl ?? "/docs") || "/docs";
    const i18n = input.i18n;
    if (i18n) {
        validateI18nConfig(i18n);
    }

    const defaultLang = i18n?.defaultLanguage ?? "__default__";
    const pagesByLocale = new Map<string, Map<string, DocsPage<TModule>>>();
    const metasByLocale = new Map<string, Map<string, MetaJson>>();

    const getLocalePages = (localeKey: string) => {
        let map = pagesByLocale.get(localeKey);
        if (!map) {
            map = new Map();
            pagesByLocale.set(localeKey, map);
        }
        return map;
    };

    const getLocaleMetas = (localeKey: string) => {
        let map = metasByLocale.get(localeKey);
        if (!map) {
            map = new Map();
            metasByLocale.set(localeKey, map);
        }
        return map;
    };

    for (const rawPage of input.pages) {
        const normalizedPath = normalizeFilePath(rawPage.filePath);
        const rawSegments = filePathToSegments(normalizedPath);
        const { locale, rest: slugs } = extractLocaleFromSegments(
            rawSegments,
            i18n,
        );
        const localeKey = locale ?? defaultLang;
        const key = slugKey(slugs);
        const bucket = getLocalePages(localeKey);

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

        const url = buildPageUrl(baseUrl, slugs, locale, i18n);

        const lastModified = data.lastModified ?? rawPage.lastModified;
        const editUrl =
            data.editUrl === false
                ? undefined
                : (data.editUrl ?? rawPage.editUrl);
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
            ...(ogImage !== undefined ? { ogImage } : {}),
        });
    }

    for (const rawMeta of input.metas ?? []) {
        const normalizedPath = normalizeFilePath(rawMeta.filePath);
        const parsed = parseMetaJson(rawMeta.data, normalizedPath);
        const dirSegments = metaPathToDirSegments(normalizedPath);
        const { locale, rest } = extractLocaleFromSegments(dirSegments, i18n);
        const localeKey = locale ?? defaultLang;
        getLocaleMetas(localeKey).set(rest.join("/"), parsed);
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
    ): readonly DocsPage<TModule>[] => {
        const primary = pagesByLocale.get(localeKey);
        if (!fallbackLang || localeKey === fallbackLang) {
            return primary ? [...primary.values()] : [];
        }
        const fallback = pagesByLocale.get(fallbackLang);
        if (!fallback) {
            return primary ? [...primary.values()] : [];
        }
        const merged = new Map<string, DocsPage<TModule>>();
        for (const [key, page] of fallback.entries()) {
            merged.set(key, {
                ...page,
                locale: localeKey,
                url: buildPageUrl(baseUrl, page.slugs, localeKey, i18n),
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
    ): ReadonlyMap<string, MetaJson> => {
        const primary = metasByLocale.get(localeKey);
        if (!fallbackLang || localeKey === fallbackLang) {
            return primary ?? new Map();
        }
        const fallback = metasByLocale.get(fallbackLang);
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
        getPage(slugs = [], locale) {
            const resolved = resolveLocale(locale, i18n) ?? defaultLang;
            const cleanSlugs = slugs.filter(Boolean);
            const key = slugKey(cleanSlugs);
            const exact = pagesByLocale.get(resolved)?.get(key);
            if (exact) return exact;
            if (fallbackLang && resolved !== fallbackLang) {
                const fb = pagesByLocale.get(fallbackLang)?.get(key);
                if (fb) {
                    return {
                        ...fb,
                        locale: resolved,
                        url: buildPageUrl(baseUrl, fb.slugs, resolved, i18n),
                    };
                }
            }
            return undefined;
        },
        getPages(locale) {
            const resolved = resolveLocale(locale, i18n) ?? defaultLang;
            return getMergedPages(resolved);
        },
        getPageTree(locale) {
            const resolved = resolveLocale(locale, i18n) ?? defaultLang;
            let cached = treeCache.get(resolved);
            if (!cached) {
                cached = buildPageTree(
                    getMergedPages(resolved),
                    getMergedMetas(resolved),
                    { rootName: input.title },
                );
                treeCache.set(resolved, cached);
            }
            return cached;
        },
        getLanguages() {
            return i18n ? [...i18n.languages] : [];
        },
        generateParams() {
            if (!i18n) {
                return getMergedPages(defaultLang).map((page) => ({
                    slug: page.slugs,
                }));
            }
            const params: {
                readonly slug: readonly string[];
                readonly lang: string;
            }[] = [];
            for (const lang of i18n.languages) {
                for (const page of getMergedPages(lang)) {
                    params.push({ slug: page.slugs, lang });
                }
            }
            return params;
        },
    };
}
