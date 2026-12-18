import type {
    SolidDocsLink,
    SolidFrameworkAdapter,
} from "@pureform-docs/solid";
import {
    Link as TanStackLink,
    useLocation,
    useNavigate,
} from "@tanstack/solid-router";

export * from "@pureform-docs/tanstack-start";
export {
    DocsLayout,
    DocsPage,
    DocsProvider,
    useDocsContext,
    type SolidDocsLink,
    type SolidFrameworkAdapter,
} from "@pureform-docs/solid";

function isExternalHref(href: string): boolean {
    return (
        /^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(href) ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:")
    );
}

const TanStackSolidDocsLink: SolidDocsLink = (props) => {
    const ariaCurrent = () => {
        const value = props["aria-current"];
        if (typeof value === "boolean") {
            return value ? "true" : "false";
        }
        return value;
    };

    if (isExternalHref(props.href) || props.href.startsWith("#")) {
        return (
            <a
                href={props.href}
                class={props.class}
                aria-current={ariaCurrent()}
                onClick={props.onClick}
            >
                {props.children}
            </a>
        );
    }

    return (
        <TanStackLink
            to={props.href}
            class={props.class}
            aria-current={ariaCurrent()}
            onClick={props.onClick}
        >
            {props.children}
        </TanStackLink>
    );
};

export function createTanStackStartSolidAdapter(): SolidFrameworkAdapter {
    return {
        name: "tanstack-start-solid",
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
        Link: TanStackSolidDocsLink,
    };
}
