"use client";

import type { DocsLinkPrefetch, FrameworkAdapter } from "@pureform-docs/core";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { useEffect, useState } from "react";

export interface AdapterLinkProps extends Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    "href" | "children"
> {
    readonly href: string;
    readonly children?: ReactNode;
    readonly external?: boolean | undefined;
    readonly prefetch?: DocsLinkPrefetch | undefined;
}

export type ReactFrameworkAdapter = FrameworkAdapter<
    (props: AdapterLinkProps) => ReactNode
>;

function createLinkComponent(
    navigate: (url: string) => void,
    formatHref: (href: string) => string = (href) => href,
): (props: AdapterLinkProps) => ReactNode {
    return function AdapterLink(props: AdapterLinkProps) {
        const {
            href,
            external,
            prefetch: _prefetch,
            onClick,
            children,
            ...rest
        } = props;
        const isExternal =
            external ||
            href.startsWith("http://") ||
            href.startsWith("https://") ||
            href.startsWith("mailto:");

        return (
            <a
                {...rest}
                href={isExternal ? href : formatHref(href)}
                target={isExternal ? (rest.target ?? "_blank") : rest.target}
                rel={
                    isExternal ? (rest.rel ?? "noopener noreferrer") : rest.rel
                }
                onClick={(event) => {
                    onClick?.(event);
                    if (
                        event.defaultPrevented ||
                        isExternal ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey ||
                        event.button !== 0
                    ) {
                        return;
                    }
                    event.preventDefault();
                    navigate(href);
                }}
            >
                {children}
            </a>
        );
    };
}

/**
 * In-memory framework adapter for tests, Storybook, and embedded widgets.
 */
export function createMemoryAdapter(
    initialPathname = "/docs",
): ReactFrameworkAdapter & {
    readonly getPathname: () => string;
    readonly setPathname: (url: string) => void;
} {
    let current = initialPathname;
    const listeners = new Set<() => void>();

    const setPathname = (url: string) => {
        if (current === url) return;
        current = url;
        for (const listener of listeners) {
            listener();
        }
    };

    const usePathname = (): (() => string) => {
        const [pathname, setState] = useState(current);
        useEffect(() => {
            const onChange = () => setState(current);
            listeners.add(onChange);
            setState(current);
            return () => {
                listeners.delete(onChange);
            };
        }, []);
        return () => pathname;
    };

    return {
        name: "memory",
        usePathname,
        useNavigate: () => setPathname,
        Link: createLinkComponent(setPathname),
        getPathname: () => current,
        setPathname,
    };
}

/**
 * Browser History API adapter for standalone React SPAs without an external router.
 */
export function createBrowserAdapter(): ReactFrameworkAdapter {
    const readPathname = () =>
        typeof window !== "undefined" ? window.location.pathname : "/";

    const listeners = new Set<() => void>();

    const notify = () => {
        for (const listener of listeners) {
            listener();
        }
    };

    const navigate = (url: string) => {
        if (typeof window !== "undefined") {
            window.history.pushState(null, "", url);
            notify();
        }
    };

    const usePathname = (): (() => string) => {
        const [pathname, setPathname] = useState(readPathname);
        useEffect(() => {
            const update = () => setPathname(readPathname());
            listeners.add(update);
            if (typeof window !== "undefined") {
                window.addEventListener("popstate", update);
            }
            return () => {
                listeners.delete(update);
                if (typeof window !== "undefined") {
                    window.removeEventListener("popstate", update);
                }
            };
        }, []);
        return () => pathname;
    };

    return {
        name: "browser",
        usePathname,
        useNavigate: () => navigate,
        Link: createLinkComponent(navigate),
    };
}

/**
 * Hash-based routing adapter (`#/docs/...`) for static hosts without history fallback.
 */
export function createHashAdapter(
    defaultPathname = "/docs",
): ReactFrameworkAdapter {
    const readHash = () => {
        if (typeof window === "undefined") return defaultPathname;
        const hash = window.location.hash.replace(/^#/, "");
        return hash.startsWith("/") ? hash : defaultPathname;
    };

    const listeners = new Set<() => void>();

    const notify = () => {
        for (const listener of listeners) {
            listener();
        }
    };

    const navigate = (url: string) => {
        if (typeof window !== "undefined") {
            window.location.hash = url.startsWith("/") ? url : `/${url}`;
            notify();
        }
    };

    const usePathname = (): (() => string) => {
        const [pathname, setPathname] = useState(readHash);
        useEffect(() => {
            const update = () => setPathname(readHash());
            listeners.add(update);
            if (typeof window !== "undefined") {
                window.addEventListener("hashchange", update);
            }
            return () => {
                listeners.delete(update);
                if (typeof window !== "undefined") {
                    window.removeEventListener("hashchange", update);
                }
            };
        }, []);
        return () => pathname;
    };

    return {
        name: "hash",
        usePathname,
        useNavigate: () => navigate,
        Link: createLinkComponent(
            navigate,
            (href) => `#${href.startsWith("/") ? href : `/${href}`}`,
        ),
    };
}
