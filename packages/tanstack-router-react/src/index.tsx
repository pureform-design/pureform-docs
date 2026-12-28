"use client";

import type { DocsLinkPrefetch } from "@pureform-docs/core";
import type {
    AdapterLinkProps,
    ReactFrameworkAdapter,
} from "@pureform-docs/react-web";
import { resolveTanStackLinkPreload } from "@pureform-docs/tanstack-router";
import {
    Link as TanStackLink,
    useNavigate,
    useRouterState,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

export * from "@pureform-docs/tanstack-router";
export {
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
    DocsProvider,
    useDocsContext,
    type AdapterLinkProps,
    type ReactFrameworkAdapter,
} from "@pureform-docs/react-web";

export interface TanStackRouterReactAdapterOptions {
    /**
     * Default preload strategy applied to internal docs links when an
     * individual link does not specify `prefetch`. When omitted, TanStack
     * Router's `defaultPreload` option applies.
     */
    readonly defaultPrefetch?: DocsLinkPrefetch | undefined;
}

function isExternalHref(href: string): boolean {
    return (
        /^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(href) ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
    );
}

function createTanStackReactDocsLink(defaultPrefetch?: DocsLinkPrefetch) {
    return function TanStackReactDocsLink({
        href,
        external: _external,
        prefetch,
        children,
        className,
        onClick,
        "aria-current": ariaCurrent,
        ...rest
    }: AdapterLinkProps): ReactNode {
        if (isExternalHref(href) || href.startsWith("#")) {
            return (
                <a
                    href={href}
                    className={className}
                    onClick={onClick}
                    aria-current={ariaCurrent}
                    {...rest}
                >
                    {children}
                </a>
            );
        }

        const preload = resolveTanStackLinkPreload(prefetch, defaultPrefetch);

        return (
            <TanStackLink
                {...(rest as Record<string, unknown>)}
                to={href}
                {...(preload !== undefined ? { preload } : {})}
                activeOptions={{ exact: true }}
                {...(className !== undefined ? { className } : {})}
                {...(onClick !== undefined ? { onClick } : {})}
                {...(ariaCurrent !== undefined
                    ? { "aria-current": ariaCurrent }
                    : {})}
            >
                {children}
            </TanStackLink>
        );
    };
}

export function createTanStackRouterReactAdapter(
    options: TanStackRouterReactAdapterOptions = {},
): ReactFrameworkAdapter {
    return {
        name: "tanstack-router-react",
        usePathname() {
            const pathname = useRouterState({
                select: (state) => state.location.pathname,
            });
            return () => pathname;
        },
        useNavigate() {
            const navigate = useNavigate();
            return (url: string) => {
                if (isExternalHref(url)) {
                    if (typeof window !== "undefined") {
                        window.location.assign(url);
                    }
                    return;
                }
                void navigate({ to: url });
            };
        },
        Link: createTanStackReactDocsLink(options.defaultPrefetch),
    };
}
