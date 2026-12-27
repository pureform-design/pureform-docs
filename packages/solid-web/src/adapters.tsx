import type { DocsLinkProps, FrameworkAdapter } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, omit, type Component } from "solid-js";

export type SolidDocsLink = Component<
    DocsLinkProps & { readonly children?: JSX.Element }
>;

export type SolidFrameworkAdapter = FrameworkAdapter<SolidDocsLink>;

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

function normalizeAriaCurrent(
    value: DocsLinkProps["aria-current"],
):
    | "page"
    | "step"
    | "location"
    | "date"
    | "time"
    | "true"
    | "false"
    | undefined {
    if (value === undefined) return undefined;
    if (typeof value === "boolean") return value ? "true" : "false";
    return value;
}

export function createMemoryAdapter(
    initialPath = "/docs",
): SolidFrameworkAdapter {
    const [pathname, setPathname] = createSignal(initialPath);

    const navigate = (href: string) => {
        setPathname(href);
    };

    const Link: SolidDocsLink = (props) => {
        const rest = omit(props, ...LINK_OWN_PROPS);
        return (
            <a
                {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                href={props.href}
                class={props.class ?? props.className}
                aria-current={normalizeAriaCurrent(props["aria-current"])}
                target={props.external ? "_blank" : undefined}
                rel={props.external ? "noreferrer noopener" : undefined}
                onClick={(event) => {
                    props.onClick?.(event);
                    if (!props.external && !event.defaultPrevented) {
                        event.preventDefault();
                        navigate(props.href);
                    }
                }}
            >
                {props.children}
            </a>
        );
    };

    return {
        name: "solid-memory",
        usePathname: () => pathname,
        useNavigate: () => navigate,
        Link,
    };
}

export function createBrowserAdapter(initialPath = "/"): SolidFrameworkAdapter {
    const readPath = () =>
        typeof window !== "undefined" ? window.location.pathname : initialPath;

    const [pathname, setPathname] = createSignal(readPath());

    const navigate = (href: string) => {
        if (typeof window === "undefined") {
            setPathname(href);
            return;
        }
        if (/^https?:\/\//i.test(href)) {
            window.location.assign(href);
            return;
        }
        window.history.pushState({}, "", href);
        setPathname(window.location.pathname);
        window.scrollTo({ top: 0 });
    };

    const usePathname = () => {
        createEffect(
            () => undefined,
            () => {
                if (typeof window === "undefined") return;
                const onPop = () => setPathname(window.location.pathname);
                window.addEventListener("popstate", onPop);
                return () => window.removeEventListener("popstate", onPop);
            },
        );
        return pathname;
    };

    const Link: SolidDocsLink = (props) => {
        const rest = omit(props, ...LINK_OWN_PROPS);
        return (
            <a
                {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                href={props.href}
                class={props.class ?? props.className}
                aria-current={normalizeAriaCurrent(props["aria-current"])}
                target={props.external ? "_blank" : undefined}
                rel={props.external ? "noreferrer noopener" : undefined}
                onClick={(event) => {
                    props.onClick?.(event);
                    if (
                        !props.external &&
                        !event.defaultPrevented &&
                        !event.metaKey &&
                        !event.ctrlKey &&
                        !event.shiftKey &&
                        !event.altKey &&
                        event.button === 0
                    ) {
                        event.preventDefault();
                        navigate(props.href);
                    }
                }}
            >
                {props.children}
            </a>
        );
    };

    return {
        name: "solid-browser",
        usePathname,
        useNavigate: () => navigate,
        Link,
    };
}

export function createHashAdapter(
    initialPath = "/docs",
): SolidFrameworkAdapter {
    const readHash = () => {
        if (typeof window === "undefined") return initialPath;
        const hash = window.location.hash.replace(/^#/, "");
        return hash || initialPath;
    };

    const [pathname, setPathname] = createSignal(readHash());

    const navigate = (href: string) => {
        if (typeof window === "undefined") {
            setPathname(href);
            return;
        }
        if (/^https?:\/\//i.test(href)) {
            window.location.assign(href);
            return;
        }
        window.location.hash = href.startsWith("#") ? href : `#${href}`;
        setPathname(readHash());
    };

    const usePathname = () => {
        createEffect(
            () => undefined,
            () => {
                if (typeof window === "undefined") return;
                const onHash = () => setPathname(readHash());
                window.addEventListener("hashchange", onHash);
                return () => window.removeEventListener("hashchange", onHash);
            },
        );
        return pathname;
    };

    const Link: SolidDocsLink = (props) => {
        const rest = omit(props, ...LINK_OWN_PROPS);
        return (
            <a
                {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                href={
                    props.external
                        ? props.href
                        : props.href.startsWith("#")
                          ? props.href
                          : `#${props.href}`
                }
                class={props.class ?? props.className}
                aria-current={normalizeAriaCurrent(props["aria-current"])}
                target={props.external ? "_blank" : undefined}
                rel={props.external ? "noreferrer noopener" : undefined}
                onClick={(event) => {
                    props.onClick?.(event);
                    if (!props.external && !event.defaultPrevented) {
                        event.preventDefault();
                        navigate(props.href);
                    }
                }}
            >
                {props.children}
            </a>
        );
    };

    return {
        name: "solid-hash",
        usePathname,
        useNavigate: () => navigate,
        Link,
    };
}
