import type { DocsLinkPrefetch } from "@pureform-docs/core";
import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid-web";
import type { JSX } from "@solidjs/web";
import {
    Link as RouterLink,
    useLocation,
    useNavigate,
} from "@tanstack/solid-router";
import { omit, Show } from "solid-js";

export interface TanStackRouterAdapterOptions {
    /**
     * Default preload strategy applied to internal docs links when an
     * individual link does not specify `prefetch`. When omitted, TanStack
     * Router's `defaultPreload` option applies.
     */
    readonly defaultPrefetch?: DocsLinkPrefetch | undefined;
}

function resolvePreload(
    prefetch: DocsLinkPrefetch | undefined,
    defaultPrefetch?: DocsLinkPrefetch,
): false | "intent" | "viewport" | "render" | undefined {
    const effective = prefetch !== undefined ? prefetch : defaultPrefetch;
    if (effective === undefined) return undefined;
    if (effective === true) return "intent";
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
 * Solid Start adapter wired to `@tanstack/solid-router` (v2 / Solid 2).
 */
export function createTanStackRouterAdapter(
    options: TanStackRouterAdapterOptions = {},
): SolidFrameworkAdapter {
    const TanStackLink: SolidDocsLink = (props): JSX.Element => {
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
            resolvePreload(props.prefetch, options.defaultPrefetch);

        return (
            <Show
                when={isExternal()}
                fallback={
                    <RouterLink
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
                    </RouterLink>
                }
            >
                <a
                    {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                    href={props.href}
                    class={props.class}
                    aria-current={ariaCurrent()}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={props.onClick}
                >
                    {props.children}
                </a>
            </Show>
        );
    };

    return {
        name: "solid-start-tanstack-router",
        usePathname: () => {
            const location = useLocation();
            return () => location().pathname;
        },
        useNavigate: () => {
            const navigate = useNavigate();
            return (url: string) => {
                void navigate({ to: url });
            };
        },
        Link: TanStackLink,
    };
}
