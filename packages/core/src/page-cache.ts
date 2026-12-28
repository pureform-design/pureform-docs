import { normalizeUrl } from "./nav.js";
import type { DocsPage, DocsSource } from "./types.js";

export interface DocsPageCache<TModule = unknown> {
    /** Synchronously return the resolved page module if already cached. */
    get(slugs: readonly string[]): TModule | undefined;
    /** Start (or join an in-flight) load for the given slugs and cache the resolved module. */
    preload(slugs: readonly string[]): Promise<TModule | undefined>;
    /** Start (or join an in-flight) load for the page matching the given URL. */
    preloadUrl(url: string): Promise<TModule | undefined>;
    /** Clear all cached modules and in-flight promises. */
    clear(): void;
}

function slugKey(slugs: readonly string[]): string {
    return slugs.join("/");
}

/**
 * In-memory module cache for `DocsSource` pages.
 *
 * Deduplicates concurrent `page.load()` calls and stores resolved modules so
 * navigations to preloaded pages can render synchronously without suspending.
 */
export function createDocsPageCache<TModule = unknown>(
    source: DocsSource<unknown>,
): DocsPageCache<TModule> {
    const resolved = new Map<string, TModule>();
    const pending = new Map<string, Promise<TModule | undefined>>();
    let urlIndex: Map<string, DocsPage<unknown>> | undefined;

    const getUrlIndex = (): Map<string, DocsPage<unknown>> => {
        if (urlIndex) return urlIndex;
        const map = new Map<string, DocsPage<unknown>>();
        const languages = source.getLanguages();
        const pages =
            languages.length > 0
                ? languages.flatMap((lang) => source.getPages(lang))
                : source.getPages();
        for (const page of pages) {
            map.set(normalizeUrl(page.url), page);
        }
        urlIndex = map;
        return map;
    };

    const preload = (
        slugs: readonly string[],
    ): Promise<TModule | undefined> => {
        const key = slugKey(slugs);
        if (resolved.has(key)) {
            return Promise.resolve(resolved.get(key));
        }
        const existing = pending.get(key);
        if (existing) {
            return existing;
        }
        const page = source.getPage(slugs);
        if (!page) {
            return Promise.resolve(undefined);
        }
        const promise = Promise.resolve(page.load())
            .then((mod) => {
                const typed = mod as TModule;
                resolved.set(key, typed);
                pending.delete(key);
                return typed;
            })
            .catch((error: unknown) => {
                pending.delete(key);
                throw error;
            });
        pending.set(key, promise);
        return promise;
    };

    return {
        get(slugs) {
            return resolved.get(slugKey(slugs));
        },
        preload,
        preloadUrl(url) {
            const page = getUrlIndex().get(normalizeUrl(url));
            if (!page) return Promise.resolve(undefined);
            return preload(page.slugs);
        },
        clear() {
            resolved.clear();
            pending.clear();
            urlIndex = undefined;
        },
    };
}
