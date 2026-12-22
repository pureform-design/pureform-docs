import type {
    DocsSource,
    FeedOptions,
    LlmsOptions,
    SearchEngine,
    SitemapOptions,
} from "@pureform-docs/core";
import {
    createFeedHandler,
    createLlmsHandler,
    createMarkdownPageHandler,
    createServerSearchHandler,
    createSitemapHandler,
    normalizeUrl,
} from "@pureform-docs/core";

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
