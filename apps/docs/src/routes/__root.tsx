import { css } from "$css";
import { isBrowserAiAvailable, type AskAiClient } from "@pureform-docs/core";
import { DocsProvider } from "@pureform-docs/solid";
import { createTanStackRouterAdapter } from "@pureform-docs/solid-start/tanstack-router";
import { createRootRoute, Link, Outlet } from "@tanstack/solid-router";
import { createSignal, onSettled } from "solid-js";

import { browserAiClient, docsTree, searchClient, siteUrl } from "../docs";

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

function RootComponent() {
    const [aiClient, setAiClient] = createSignal<AskAiClient | undefined>(
        undefined,
    );

    onSettled(() => {
        void isBrowserAiAvailable().then((available) => {
            if (available) {
                setAiClient(() => browserAiClient);
            }
        });
    });

    return (
        <DocsProvider
            adapter={adapter}
            tree={docsTree}
            siteUrl={siteUrl}
            searchClient={searchClient}
            aiClient={aiClient()}
        >
            <Outlet />
        </DocsProvider>
    );
}

export const Route = createRootRoute({
    head: () => ({
        meta: [{ title: "Pureform Docs" }],
    }),
    component: RootComponent,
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
