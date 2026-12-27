import type {
    DocsPage as CoreDocsPage,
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
import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid-web";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

const LINK_OWN_PROPS = [
    "href",
    "class",
    "className",
    "external",
    "prefetch",
    "aria-current",
    "onClick",
    "children",
] as const;

export interface CustomSolidRouterOptions {
    /** Display name for diagnostics/debugging. */
    readonly name?: string;
    /** Reactive hook returning an accessor for the current pathname. */
    readonly usePathname: () => () => string;
    /** Hook returning a navigation function for client-side transitions. */
    readonly useNavigate: () => (url: string) => void;
    /**
     * Optional custom Link component. When omitted, a standard `<a>` element
     * wired to `useNavigate()` for internal links is generated automatically.
     */
    readonly Link?: SolidDocsLink;
}

/**
 * Router-agnostic Solid Start adapter factory.
 *
 * Plug in any router (custom signals router, Wouter, hash router, etc.) by
 * providing `usePathname`, `useNavigate`, and optionally `Link`.
 */
export function createSolidStartAdapter(
    options: CustomSolidRouterOptions,
): SolidFrameworkAdapter {
    const DefaultLink: SolidDocsLink = (props): JSX.Element => {
        const navigate = options.useNavigate();
        const rest = omit(props, ...LINK_OWN_PROPS);

        const isExternal = () =>
            props.external ||
            props.href.startsWith("http://") ||
            props.href.startsWith("https://") ||
            props.href.startsWith("mailto:");

        const ariaCurrent = () => {
            const value = props["aria-current"];
            if (value === true) return "true" as const;
            if (value === false) return "false" as const;
            return value;
        };

        return (
            <a
                {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                href={props.href}
                class={props.class}
                aria-current={ariaCurrent()}
                target={isExternal() ? "_blank" : undefined}
                rel={isExternal() ? "noopener noreferrer" : undefined}
                onClick={(event) => {
                    if (typeof props.onClick === "function") {
                        props.onClick(event);
                    }
                    if (
                        event.defaultPrevented ||
                        isExternal() ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey ||
                        event.button !== 0
                    ) {
                        return;
                    }
                    event.preventDefault();
                    navigate(props.href);
                }}
            >
                {props.children}
            </a>
        );
    };

    return {
        name: options.name ?? "solid-start-custom",
        usePathname: options.usePathname,
        useNavigate: options.useNavigate,
        Link: options.Link ?? DefaultLink,
    };
}

export interface DocsMiddlewareOptions {
    readonly source: DocsSource;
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

/**
 * Web-standard middleware compatible with `@solidjs/vite-plugin` Start mode
 * (`StartMiddleware`) and any Fetch-based server runtime.
 *
 * Serves:
 * - `<aiPath>` (default `/api/ai`) when `aiHandler` is provided
 * - `<mcpPath>` (default `/api/mcp`) when `mcpHandler` is provided
 * - `GET <searchPath>` (default `/api/search`) via `createServerSearchHandler`
 * - `GET /llms.txt`, `GET /llms-full.txt`, and `GET <page>.md` via `createLlmsHandler`
 * - `GET /sitemap.xml` when `sitemapOptions` is provided
 * - `GET /rss.xml` and `GET /atom.xml` when `feedOptions` is provided
 *
 * Calls `next()` (or returns `undefined`) for all other requests.
 */
export function createDocsMiddleware(options: DocsMiddlewareOptions) {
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

    return async (
        event: { readonly request: Request },
        next?: () => Promise<Response> | Response,
    ): Promise<Response | undefined> => {
        const url = new URL(event.request.url);
        const pathname = normalizeUrl(url.pathname);

        if (options.aiHandler && pathname === aiPath) {
            return options.aiHandler(event.request);
        }

        if (options.mcpHandler && pathname === mcpPath) {
            return options.mcpHandler(event.request);
        }

        if (event.request.method !== "GET" && event.request.method !== "HEAD") {
            return next ? next() : undefined;
        }

        if (searchHandler && pathname === searchPath) {
            return searchHandler(event.request);
        }

        if (pathname === "/llms.txt" || pathname === "/llms-full.txt") {
            return llmsHandler(event.request);
        }

        if (sitemapHandler && pathname === "/sitemap.xml") {
            return sitemapHandler(event.request);
        }

        if (
            feedHandler &&
            (pathname === "/rss.xml" || pathname === "/atom.xml")
        ) {
            return feedHandler(event.request);
        }

        if (pathname.endsWith(".md")) {
            const response = markdownPageHandler(event.request);
            if (response.status !== 404) {
                return response;
            }
        }

        return next ? next() : undefined;
    };
}

export interface SolidStartRouteHandlerContext {
    readonly request: Request;
}

export interface SolidStartRouteHandlers {
    readonly GET: (
        event: SolidStartRouteHandlerContext,
    ) => Promise<Response> | Response;
}

export function createDocsSearchRouteHandlers(
    engine: SearchEngine,
): SolidStartRouteHandlers {
    const handler = createServerSearchHandler(engine);
    return {
        GET: ({ request }) => handler(request),
    };
}

export function createDocsLlmsRouteHandlers<TModule = unknown>(
    source: DocsSource<TModule>,
    options?: LlmsOptions,
): SolidStartRouteHandlers {
    const handler = createLlmsHandler(source, options);
    return {
        GET: ({ request }) => handler(request),
    };
}

export function createDocsMarkdownRouteHandlers<TModule = unknown>(
    source: DocsSource<TModule>,
): SolidStartRouteHandlers {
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

export interface ResolvedDocsRequest {
    readonly pathname: string;
    readonly slugs: readonly string[];
    readonly locale?: string;
    readonly page: CoreDocsPage | undefined;
}

/**
 * Router-agnostic request/URL resolver for Solid Start loaders and SSR entries.
 */
export function resolveDocsRequest(
    source: DocsSource,
    requestOrUrl: Request | URL | string,
    locale?: string,
): ResolvedDocsRequest {
    const rawUrl =
        typeof requestOrUrl === "string"
            ? requestOrUrl
            : requestOrUrl instanceof URL
              ? requestOrUrl.pathname
              : new URL(requestOrUrl.url).pathname;

    const pathname = normalizeUrl(rawUrl);
    const base = normalizeUrl(source.baseUrl);
    let relative = pathname;
    if (base !== "/" && pathname.startsWith(base)) {
        relative = pathname.slice(base.length);
    }

    const slugs = relative.split("/").filter(Boolean);
    const page = source.getPage(slugs, locale);

    return {
        pathname,
        slugs,
        ...(locale !== undefined ? { locale } : {}),
        page,
    };
}

export interface DocsHeadTag {
    readonly tag: "title" | "meta";
    readonly content?: string;
    readonly attrs?: Readonly<Record<string, string>>;
}

export interface DocsHeadOptions {
    readonly siteTitle?: string | undefined;
    readonly titleSeparator?: string | undefined;
    readonly baseUrl?: string | undefined;
    readonly ogImage?: string | undefined;
}

function resolveAbsoluteHeadUrl(pathOrUrl: string, baseUrl?: string): string {
    if (/^https?:\/\//i.test(pathOrUrl) || !baseUrl) {
        return pathOrUrl;
    }
    const normalizedBase = baseUrl.replace(/\/+$/, "");
    return `${normalizedBase}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

/**
 * Builds framework-agnostic SSR head tags for a resolved docs page.
 */
export function createDocsHeadTags(
    page: CoreDocsPage | undefined,
    options?: DocsHeadOptions,
): readonly DocsHeadTag[] {
    const siteTitle = options?.siteTitle;
    const sep = options?.titleSeparator ?? " — ";
    const pageTitle = page?.data.title ?? "Not Found";
    const fullTitle = siteTitle ? `${pageTitle}${sep}${siteTitle}` : pageTitle;

    const ogImagePath = page?.ogImage ?? options?.ogImage;
    const ogImage = ogImagePath
        ? resolveAbsoluteHeadUrl(ogImagePath, options?.baseUrl)
        : undefined;

    const tags: DocsHeadTag[] = [
        { tag: "title", content: fullTitle },
        {
            tag: "meta",
            attrs: { property: "og:title", content: fullTitle },
        },
        {
            tag: "meta",
            attrs: { property: "og:type", content: "article" },
        },
        {
            tag: "meta",
            attrs: {
                name: "twitter:card",
                content: ogImage ? "summary_large_image" : "summary",
            },
        },
        {
            tag: "meta",
            attrs: { name: "twitter:title", content: fullTitle },
        },
    ];

    if (page?.data.description) {
        tags.push(
            {
                tag: "meta",
                attrs: { name: "description", content: page.data.description },
            },
            {
                tag: "meta",
                attrs: {
                    property: "og:description",
                    content: page.data.description,
                },
            },
            {
                tag: "meta",
                attrs: {
                    name: "twitter:description",
                    content: page.data.description,
                },
            },
        );
    }

    if (page && options?.baseUrl) {
        tags.push({
            tag: "meta",
            attrs: {
                property: "og:url",
                content: resolveAbsoluteHeadUrl(page.url, options.baseUrl),
            },
        });
    }

    if (ogImage) {
        tags.push(
            {
                tag: "meta",
                attrs: { property: "og:image", content: ogImage },
            },
            {
                tag: "meta",
                attrs: { name: "twitter:image", content: ogImage },
            },
        );
    }

    return tags;
}

export {
    AskAiSheet,
    Breadcrumbs,
    CodeTabs,
    createBrowserAdapter,
    createHashAdapter,
    createMemoryAdapter,
    DocsFooter,
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
    DocsProvider,
    LocaleSelect,
    PageFeedback,
    PageLlmActions,
    PageTree,
    SearchDialog,
    Sidebar,
    ThemeToggle,
    Toc,
    useDocsContext,
    VersionSelect,
    type AskAiSheetProps,
    type CodeTabItem,
    type CodeTabsProps,
    type PageFeedbackProps,
    type PageLlmActionItem,
    type PageLlmActionsProps,
    type SolidDocsLink,
    type SolidFrameworkAdapter,
    type VersionSelectProps,
} from "@pureform-docs/solid-web";
