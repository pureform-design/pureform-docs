import type { DocsLinkPrefetch } from "@pureform-docs/core";
import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid-web";
import { resolveTanStackLinkPreload } from "@pureform-docs/tanstack-router";
import type { JSX } from "@solidjs/web";
import {
    Link as TanStackLink,
    useLocation,
    useNavigate,
} from "@tanstack/solid-router";
import { omit, Show } from "solid-js";

export * from "@pureform-docs/tanstack-router";
export {
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
    DocsProvider,
    useDocsContext,
    type SolidDocsLink,
    type SolidFrameworkAdapter,
} from "@pureform-docs/solid-web";

export interface TanStackRouterSolidAdapterOptions {
    /**
     * Default preload strategy applied to internal docs links when an
     * individual link does not specify `prefetch`. When omitted, TanStack
     * Router's `defaultPreload` option applies.
     */
    readonly defaultPrefetch?: DocsLinkPrefetch | undefined;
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

function isExternalHref(href: string): boolean {
    return (
        /^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(href) ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
    );
}

function createTanStackSolidDocsLink(
    defaultPrefetch?: DocsLinkPrefetch,
): SolidDocsLink {
    return (props) => {
        const rest = omit(props, ...LINK_OWN_PROPS);
        const ariaCurrent = () => {
            const value = props["aria-current"];
            if (typeof value === "boolean") {
                return value ? "true" : "false";
            }
            return value;
        };
        const preload = () =>
            resolveTanStackLinkPreload(props.prefetch, defaultPrefetch);

        return (
            <Show
                when={isExternalHref(props.href) || props.href.startsWith("#")}
                fallback={
                    <TanStackLink
                        {...(rest as Record<string, unknown>)}
                        to={props.href}
                        {...(preload() !== undefined
                            ? { preload: preload()! }
                            : {})}
                        activeOptions={{ exact: true }}
                        class={props.class}
                        aria-current={ariaCurrent()}
                        onClick={props.onClick}
                    >
                        {props.children}
                    </TanStackLink>
                }
            >
                <a
                    {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                    href={props.href}
                    class={props.class}
                    aria-current={ariaCurrent()}
                    onClick={props.onClick}
                >
                    {props.children}
                </a>
            </Show>
        );
    };
}

export function createTanStackRouterSolidAdapter(
    options: TanStackRouterSolidAdapterOptions = {},
): SolidFrameworkAdapter {
    return {
        name: "tanstack-router-solid",
        usePathname() {
            const location = useLocation();
            return () => location().pathname;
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
        Link: createTanStackSolidDocsLink(options.defaultPrefetch),
    };
}
