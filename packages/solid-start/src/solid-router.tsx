import {
    findBreadcrumbs,
    findNeighbour,
    normalizeUrl,
    type BreadcrumbItem,
    type DocsLinkPrefetch,
    type DocsPage,
    type DocsPageCache,
    type DocsSource,
} from "@pureform-docs/core";
import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid-web";
import {
    useLocation,
    useNavigate,
    type Params,
    type RoutePreloadFunc,
    type RoutePreloadFuncArgs,
} from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

export type SolidRouterLinkPreload = "intent" | "viewport" | "eager" | "false";

export interface SolidRouterAdapterOptions {
    /** Default link prefetch strategy applied when a link does not specify `prefetch`. */
    readonly defaultPrefetch?: DocsLinkPrefetch | undefined;
}

/**
 * Normalize a framework-agnostic `DocsLinkPrefetch` value into `@solidjs/router`
 * v2's `preload` anchor attribute (`"intent" | "viewport" | "eager" | "false"`).
 * Returns `undefined` when neither the link nor the adapter specifies a strategy
 * so the router's `preloadLinks` configuration applies.
 */
export function resolveSolidRouterLinkPreload(
    prefetch: DocsLinkPrefetch | undefined,
    defaultPrefetch?: DocsLinkPrefetch,
): SolidRouterLinkPreload | undefined {
    const effective = prefetch !== undefined ? prefetch : defaultPrefetch;
    if (effective === undefined) return undefined;
    if (effective === false) return "false";
    if (effective === true) return "intent";
    if (effective === "render") return "eager";
    return effective;
}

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

/**
 * Solid Start adapter wired to `@solidjs/router` (v2 / Solid 2).
 */
export function createSolidRouterAdapter(
    options?: SolidRouterAdapterOptions,
): SolidFrameworkAdapter {
    const defaultPrefetch = options?.defaultPrefetch;

    const SolidRouterLink: SolidDocsLink = (props): JSX.Element => {
        const navigate = useNavigate();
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

        const preload = () =>
            isExternal()
                ? undefined
                : resolveSolidRouterLinkPreload(
                      props.prefetch,
                      defaultPrefetch,
                  );

        return (
            <a
                {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                {...(preload() !== undefined
                    ? ({ preload: preload() } as Record<string, unknown>)
                    : {})}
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
        name: "solid-start-solid-router",
        usePathname: () => {
            const location = useLocation();
            return () => location.pathname;
        },
        useNavigate: () => {
            const navigate = useNavigate();
            return (url: string) => {
                navigate(url);
            };
        },
        Link: SolidRouterLink,
    };
}

export interface SolidRouterDocsPreloadOptions<TModule = unknown> {
    /** Optional `DocsPageCache` to warm (non-blocking) when the route preloads or navigates. */
    readonly cache?: DocsPageCache<TModule> | undefined;
    /**
     * Trigger a non-blocking `cache.preload(slugs)` call during route preload.
     * Defaults to `true` on the client when `cache` is provided, and `false` on SSR.
     */
    readonly preload?: boolean | undefined;
    /** Route param name holding the catch-all slug (e.g. `"slug"` for `/docs/*slug`). */
    readonly param?: string | undefined;
    /** Optional language code for i18n sources. */
    readonly language?: string | undefined;
    /** Optional handler invoked when no page matches the resolved path. */
    readonly onNotFound?: ((slugs: readonly string[]) => void) | undefined;
}

export interface SolidRouterDocsPreloadData<TModule = unknown> {
    readonly page: DocsPage<TModule>;
    readonly slugs: readonly string[];
    readonly url: string;
    readonly breadcrumbs: readonly BreadcrumbItem[];
    readonly neighbours: ReturnType<typeof findNeighbour>;
}

function parseSlugParam(value: string): readonly string[] {
    const trimmed = value.replace(/^\/+|\/+$/g, "");
    if (!trimmed) return [];
    return trimmed.split("/").filter(Boolean);
}

function resolvePageFromArgs<TModule>(
    source: DocsSource<TModule>,
    args: RoutePreloadFuncArgs<Params>,
    options?: SolidRouterDocsPreloadOptions<TModule>,
): { page: DocsPage<TModule> | undefined; slugs: readonly string[] } {
    const paramKey = options?.param;
    const rawParam =
        paramKey !== undefined
            ? args.params[paramKey]
            : (args.params.slug ?? args.params["*"]);

    if (typeof rawParam === "string") {
        const slugs = parseSlugParam(rawParam);
        return {
            page: source.getPage(slugs, options?.language),
            slugs,
        };
    }

    const pathname = normalizeUrl(args.location.pathname);
    const pages = source.getPages(options?.language);
    const match = pages.find((page) => normalizeUrl(page.url) === pathname);
    return {
        page: match,
        slugs: match ? match.slugs : parseSlugParam(pathname),
    };
}

/**
 * Create a `@solidjs/router` v2 route `preload` function that resolves docs
 * metadata and warms an optional `DocsPageCache` whenever the router's link
 * preloaders (`intentPreload`, `viewportPreload`, `eagerPreload`) or
 * `usePreloadRoute()` fire.
 */
export function createSolidRouterDocsPreload<TModule = unknown>(
    source: DocsSource<TModule>,
    options?: SolidRouterDocsPreloadOptions<TModule>,
): RoutePreloadFunc<SolidRouterDocsPreloadData<TModule> | undefined> {
    return (args) => {
        const { page, slugs } = resolvePageFromArgs(source, args, options);
        if (!page) {
            options?.onNotFound?.(slugs);
            return undefined;
        }

        const shouldPreload =
            options?.preload ??
            (options?.cache !== undefined && typeof window !== "undefined");
        if (shouldPreload && options?.cache) {
            void options.cache.preload(page.slugs).catch(() => {});
        }

        const tree = source.getPageTree(options?.language);
        return {
            page,
            slugs: page.slugs,
            url: page.url,
            breadcrumbs: findBreadcrumbs(tree, page.url),
            neighbours: findNeighbour(tree, page.url),
        };
    };
}
