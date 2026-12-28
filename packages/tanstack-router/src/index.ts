import type {
    BreadcrumbItem,
    DocsLinkPrefetch,
    DocsPage,
    DocsPageCache,
    DocsSource,
    PageTreeItem,
} from "@pureform-docs/core";
import { findBreadcrumbs, findNeighbour } from "@pureform-docs/core";

export type TanStackLinkPreload = false | "intent" | "viewport" | "render";

/**
 * Normalize a framework-agnostic `DocsLinkPrefetch` value into TanStack Router's
 * `<Link preload>` prop. Returns `undefined` when neither the link nor the
 * adapter specifies a strategy so the router's `defaultPreload` applies.
 */
export function resolveTanStackLinkPreload(
    prefetch: DocsLinkPrefetch | undefined,
    defaultPrefetch?: DocsLinkPrefetch,
): TanStackLinkPreload | undefined {
    const effective = prefetch !== undefined ? prefetch : defaultPrefetch;
    if (effective === undefined) return undefined;
    if (effective === true) return "intent";
    return effective;
}

export function parseSplatSlug(splat?: string): readonly string[] {
    if (!splat) return [];
    return splat
        .split("/")
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0);
}

export type SerializableDocsPage = Omit<DocsPage<unknown>, "load">;

export interface DocsLoaderOptions<TModule = unknown> {
    readonly onNotFound?: (slugs: readonly string[]) => never;
    readonly formatTitle?: (page: DocsPage<TModule>) => string;
    /**
     * Optional `DocsPageCache` populated non-blockingly when the loader runs
     * (including during TanStack Router's `"intent"` / `"viewport"` preloads).
     */
    readonly cache?: DocsPageCache<TModule> | undefined;
    /**
     * Warm the page module (`page.load()` or `cache.preload(slugs)`) whenever
     * the loader executes. Defaults to `true` when `cache` is provided or on
     * the client (`typeof window !== "undefined"`). Set to `false` to disable.
     */
    readonly preload?: boolean | undefined;
}

export interface DocsLoaderResult {
    readonly page: SerializableDocsPage;
    readonly slugs: readonly string[];
    readonly url: string;
    readonly neighbours: {
        readonly previous?: PageTreeItem | undefined;
        readonly next?: PageTreeItem | undefined;
    };
    readonly breadcrumbs: readonly BreadcrumbItem[];
}

export class DocsNotFoundError extends Error {
    public readonly status = 404;
    public readonly slugs: readonly string[];

    public constructor(slugs: readonly string[]) {
        super(`Documentation page not found: /${slugs.join("/")}`);
        this.name = "DocsNotFoundError";
        this.slugs = slugs;
    }
}

export function createDocsLoader<TModule = unknown>(
    source: DocsSource<TModule>,
    options: DocsLoaderOptions<TModule> = {},
): (ctx: {
    readonly params: { readonly _splat?: string | undefined };
}) => DocsLoaderResult {
    return ({ params }) => {
        const slugs = parseSplatSlug(params._splat);
        const page = source.getPage(slugs);
        if (!page) {
            if (options.onNotFound) {
                options.onNotFound(slugs);
            }
            throw new DocsNotFoundError(slugs);
        }

        const shouldPreload =
            options.preload ??
            (options.cache !== undefined || typeof window !== "undefined");
        if (shouldPreload) {
            if (options.cache) {
                void options.cache.preload(slugs).catch(() => {});
            } else {
                void Promise.resolve(page.load()).catch(() => {});
            }
        }

        const pageTree = source.getPageTree(page.locale);
        const { load: _load, ...serializablePage } = page;

        return {
            page: serializablePage,
            slugs,
            url: page.url,
            neighbours: findNeighbour(pageTree, page.url),
            breadcrumbs: findBreadcrumbs(pageTree, page.url),
        };
    };
}

export interface DocsHeadOptions {
    readonly siteTitle?: string | undefined;
    readonly baseUrl?: string | undefined;
    /** Fallback Open Graph image URL when the page has no generated or frontmatter `ogImage`. */
    readonly ogImage?: string | undefined;
}

export type TanStackMetaEntry =
    | { readonly title: string }
    | { readonly name: string; readonly content: string }
    | { readonly property: string; readonly content: string };

export interface TanStackHeadResult {
    meta: TanStackMetaEntry[];
}

function resolveAbsoluteUrl(pathOrUrl: string, baseUrl?: string): string {
    if (/^https?:\/\//i.test(pathOrUrl) || !baseUrl) {
        return pathOrUrl;
    }
    const normalizedBase = baseUrl.replace(/\/+$/, "");
    return `${normalizedBase}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function createDocsHead(
    page: SerializableDocsPage | undefined,
    options: DocsHeadOptions = {},
): TanStackHeadResult {
    if (!page) {
        return {
            meta: options.siteTitle ? [{ title: options.siteTitle }] : [],
        };
    }

    const pageTitle = page.data.title;
    const title = options.siteTitle
        ? `${pageTitle} | ${options.siteTitle}`
        : pageTitle;

    const ogImagePath = page.ogImage ?? options.ogImage;
    const ogImage = ogImagePath
        ? resolveAbsoluteUrl(ogImagePath, options.baseUrl)
        : undefined;

    const meta: TanStackMetaEntry[] = [
        { title },
        { property: "og:title", content: title },
        { property: "og:type", content: "article" },
        {
            name: "twitter:card",
            content: ogImage ? "summary_large_image" : "summary",
        },
        { name: "twitter:title", content: title },
    ];

    if (page.data.description) {
        meta.push(
            { name: "description", content: page.data.description },
            { property: "og:description", content: page.data.description },
            { name: "twitter:description", content: page.data.description },
        );
    }

    if (options.baseUrl) {
        meta.push({
            property: "og:url",
            content: resolveAbsoluteUrl(page.url, options.baseUrl),
        });
    }

    if (ogImage) {
        meta.push(
            { property: "og:image", content: ogImage },
            { name: "twitter:image", content: ogImage },
        );
    }

    return { meta };
}
