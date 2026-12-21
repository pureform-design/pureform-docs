import type {
    BreadcrumbItem,
    DocsPage,
    DocsSource,
    FeedOptions,
    LlmsOptions,
    PageTreeItem,
    SearchEngine,
    SitemapOptions,
} from "@pureform-docs/core";
import {
    createFeedHandler,
    createLlmsHandler,
    createMarkdownPageHandler,
    createServerSearchHandler,
    createSitemapHandler,
    findBreadcrumbs,
    findNeighbour,
    normalizeUrl,
} from "@pureform-docs/core";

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

export interface TanStackServerHandlerContext {
    readonly request: Request;
}

export interface TanStackRouteHandlers {
    readonly GET: (
        ctx: TanStackServerHandlerContext,
    ) => Promise<Response> | Response;
}

export function createDocsSearchRouteHandlers(
    engine: SearchEngine,
): TanStackRouteHandlers {
    const handler = createServerSearchHandler(engine);
    return {
        GET: ({ request }) => handler(request),
    };
}

export function createDocsLlmsRouteHandlers<TModule = unknown>(
    source: DocsSource<TModule>,
    options?: LlmsOptions,
): TanStackRouteHandlers {
    const handler = createLlmsHandler(source, options);
    return {
        GET: ({ request }) => handler(request),
    };
}

export function createDocsMarkdownRouteHandlers<TModule = unknown>(
    source: DocsSource<TModule>,
): TanStackRouteHandlers {
    const handler = createMarkdownPageHandler(source);
    return {
        GET: ({ request }) => handler(request),
    };
}

export interface DocsApiHandlersOptions<TModule = unknown> {
    readonly source: DocsSource<TModule>;
    readonly searchEngine?: SearchEngine;
    readonly llmsOptions?: LlmsOptions;
}

export function createDocsApiHandlers<TModule = unknown>(
    options: DocsApiHandlersOptions<TModule>,
) {
    return {
        search: options.searchEngine
            ? createDocsSearchRouteHandlers(options.searchEngine)
            : undefined,
        llms: createDocsLlmsRouteHandlers(options.source, options.llmsOptions),
        markdown: createDocsMarkdownRouteHandlers(options.source),
    };
}

export interface DocsMiddlewareOptions<TModule = unknown> {
    readonly source: DocsSource<TModule>;
    readonly searchEngine?: SearchEngine | undefined;
    readonly searchPath?: string | undefined;
    /** Optional Web Fetch handler from `createDocsAiHandler` in `@pureform-docs/ai`. */
    readonly aiHandler?:
        | ((request: Request) => Promise<Response> | Response)
        | undefined;
    /** Path for the AI chat endpoint. Defaults to `"/api/ai"`. */
    readonly aiPath?: string | undefined;
    /** Optional Web Fetch handler from `createDocsMcpHandler` in `@pureform-docs/ai`. */
    readonly mcpHandler?:
        | ((request: Request) => Promise<Response> | Response)
        | undefined;
    /** Path for the Streamable HTTP MCP endpoint. Defaults to `"/api/mcp"`. */
    readonly mcpPath?: string | undefined;
    readonly llmsOptions?: LlmsOptions | undefined;
    readonly sitemapOptions?: SitemapOptions | undefined;
    readonly feedOptions?: FeedOptions | undefined;
}

export interface TanStackMiddlewareContext<TNextResult = unknown> {
    readonly request: Request;
    readonly next: () => Promise<TNextResult> | TNextResult;
}

/**
 * Request middleware handler compatible with TanStack Start's
 * `createMiddleware().server(createDocsMiddleware({ ... }))`.
 *
 * Serves:
 * - `<aiPath>` (default `/api/ai`) when `aiHandler` is provided
 * - `<mcpPath>` (default `/api/mcp`) when `mcpHandler` is provided
 * - `GET`/`HEAD` `<searchPath>` (default `/api/search`) via `createServerSearchHandler`
 * - `GET`/`HEAD` `/llms.txt` and `/llms-full.txt` via `createLlmsHandler`
 * - `GET`/`HEAD` `/sitemap.xml` when `sitemapOptions` is provided
 * - `GET`/`HEAD` `/rss.xml` and `/atom.xml` when `feedOptions` is provided
 * - `GET`/`HEAD` `<page>.md` via `createMarkdownPageHandler`
 *
 * Calls `next()` for all other requests.
 */
export function createDocsMiddleware<TModule = unknown>(
    options: DocsMiddlewareOptions<TModule>,
): <TNextResult>(
    ctx: TanStackMiddlewareContext<TNextResult>,
) => Promise<Response | TNextResult> {
    const searchPath = normalizeUrl(options.searchPath ?? "/api/search");
    const aiPath = normalizeUrl(options.aiPath ?? "/api/ai");
    const mcpPath = normalizeUrl(options.mcpPath ?? "/api/mcp");
    const searchHandler = options.searchEngine
        ? createServerSearchHandler(options.searchEngine)
        : undefined;
    const llmsHandler = createLlmsHandler(options.source, options.llmsOptions);
    const sitemapHandler = options.sitemapOptions
        ? createSitemapHandler(options.source, options.sitemapOptions)
        : undefined;
    const feedHandler = options.feedOptions
        ? createFeedHandler(options.source, options.feedOptions)
        : undefined;
    const markdownPageHandler = createMarkdownPageHandler(options.source);

    return async <TNextResult>({
        request,
        next,
    }: TanStackMiddlewareContext<TNextResult>): Promise<
        Response | TNextResult
    > => {
        const pathname = normalizeUrl(new URL(request.url).pathname);

        if (options.aiHandler && pathname === aiPath) {
            return options.aiHandler(request);
        }

        if (options.mcpHandler && pathname === mcpPath) {
            return options.mcpHandler(request);
        }

        if (request.method !== "GET" && request.method !== "HEAD") {
            return next();
        }

        if (searchHandler && pathname === searchPath) {
            return searchHandler(request);
        }

        if (pathname === "/llms.txt" || pathname === "/llms-full.txt") {
            return llmsHandler(request);
        }

        if (sitemapHandler && pathname === "/sitemap.xml") {
            return sitemapHandler(request);
        }

        if (
            feedHandler &&
            (pathname === "/rss.xml" || pathname === "/atom.xml")
        ) {
            return feedHandler(request);
        }

        if (pathname.endsWith(".md")) {
            const response = markdownPageHandler(request);
            if (response.status !== 404) {
                return response;
            }
        }

        return next();
    };
}
