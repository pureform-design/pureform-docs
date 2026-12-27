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
export function createTanStackRouterAdapter(): SolidFrameworkAdapter {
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

        return (
            <Show
                when={isExternal()}
                fallback={
                    <RouterLink
                        {...(rest as Record<string, unknown>)}
                        to={props.href}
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
