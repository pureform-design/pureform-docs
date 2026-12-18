import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid";
import type { JSX } from "@solidjs/web";
import {
    Link as RouterLink,
    useLocation,
    useNavigate,
} from "@tanstack/solid-router";

/**
 * Solid Start adapter wired to `@tanstack/solid-router` (v2 / Solid 2).
 */
export function createTanStackRouterAdapter(): SolidFrameworkAdapter {
    const TanStackLink: SolidDocsLink = (props): JSX.Element => {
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

        return isExternal() ? (
            <a
                href={props.href}
                class={props.class}
                aria-current={ariaCurrent()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={props.onClick}
            >
                {props.children}
            </a>
        ) : (
            <RouterLink
                to={props.href}
                class={props.class}
                aria-current={ariaCurrent()}
                onClick={props.onClick}
            >
                {props.children}
            </RouterLink>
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
