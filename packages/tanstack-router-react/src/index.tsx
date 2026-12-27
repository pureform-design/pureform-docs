"use client";

import type {
    AdapterLinkProps,
    ReactFrameworkAdapter,
} from "@pureform-docs/react-web";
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

function isExternalHref(href: string): boolean {
    return (
        /^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(href) ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
    );
}

function TanStackReactDocsLink({
    href,
    external: _external,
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

    return (
        <TanStackLink
            {...(rest as Record<string, unknown>)}
            to={href}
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
}

export function createTanStackRouterReactAdapter(): ReactFrameworkAdapter {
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
        Link: TanStackReactDocsLink,
    };
}
