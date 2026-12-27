import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid-web";
import { useLocation, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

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
export function createSolidRouterAdapter(): SolidFrameworkAdapter {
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

        return (
            <a
                {...(rest as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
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
