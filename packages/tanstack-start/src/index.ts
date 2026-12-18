import type {
    BreadcrumbItem,
    DocsPage,
    DocsSource,
    LlmsOptions,
    PageTreeItem,
    SearchEngine,
} from "@pureform-docs/core";
import {
    createLlmsHandler,
    createMarkdownPageHandler,
    createServerSearchHandler,
    findBreadcrumbs,
    findNeighbour,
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
    readonly params: { readonly _splat?: string };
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
    readonly siteTitle?: string;
    readonly baseUrl?: string;
}

export type TanStackMetaEntry =
    | { readonly title: string }
    | { readonly name: string; readonly content: string }
    | { readonly property: string; readonly content: string };

export interface TanStackHeadResult {
    meta: TanStackMetaEntry[];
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

    const meta: TanStackMetaEntry[] = [
        { title },
        { property: "og:title", content: title },
    ];

    if (page.data.description) {
        meta.push(
            { name: "description", content: page.data.description },
            { property: "og:description", content: page.data.description },
        );
    }

    if (options.baseUrl) {
        const normalizedBase = options.baseUrl.replace(/\/+$/, "");
        meta.push({
            property: "og:url",
            content: `${normalizedBase}${page.url}`,
        });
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
