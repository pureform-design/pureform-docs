import { css } from "$css";
import { DocsProvider } from "@pureform-docs/solid";
import { createTanStackRouterAdapter } from "@pureform-docs/solid-start/tanstack-router";
import { PureformProvider } from "@pureform/solid";
import {
    createRootRoute,
    HeadContent,
    Link,
    Outlet,
} from "@tanstack/solid-router";

import { registry } from "../../.pureform";
import { docsTree, searchClient } from "../docs";

const adapter = createTanStackRouterAdapter();

const notFoundStyles = css({
    maxWidth: "40rem",
    marginInline: "auto",
    paddingBlock: "4rem",
    paddingInline: "1.5rem",
});

const backLinkStyles = css({
    display: "inline-block",
    marginTop: "1rem",
    paddingBlock: "0.5rem",
    paddingInline: "1rem",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    borderRadius: "0.5rem",
    textDecoration: "none",
    color: "onSurface",
});

export const Route = createRootRoute({
    head: () => ({
        meta: [{ title: "PureForm Docs" }],
    }),
    component: () => (
        <>
            <HeadContent />
            <PureformProvider registry={registry}>
                <DocsProvider
                    adapter={adapter}
                    tree={docsTree}
                    searchClient={searchClient}
                >
                    <Outlet />
                </DocsProvider>
            </PureformProvider>
        </>
    ),
    notFoundComponent: () => (
        <main class={notFoundStyles}>
            <h1>Page Not Found</h1>
            <p>The page you requested could not be found.</p>
            <Link to="/docs/$" params={{ _splat: "" }} class={backLinkStyles}>
                Back to Documentation
            </Link>
        </main>
    ),
});
