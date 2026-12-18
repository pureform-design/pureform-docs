import { DocsProvider } from "@pureform-docs/solid";
import { createTanStackRouterAdapter } from "@pureform-docs/solid-start/tanstack-router";
import {
    createRootRoute,
    HeadContent,
    Link,
    Outlet,
} from "@tanstack/solid-router";

import { docsTree, searchClient } from "../docs";

const adapter = createTanStackRouterAdapter();

export const Route = createRootRoute({
    head: () => ({
        meta: [{ title: "PureForm Docs" }],
    }),
    component: () => (
        <>
            <HeadContent />
            <DocsProvider
                adapter={adapter}
                tree={docsTree}
                searchClient={searchClient}
            >
                <Outlet />
            </DocsProvider>
        </>
    ),
    notFoundComponent: () => (
        <main class="pf-home">
            <h1>Page Not Found</h1>
            <p>The page you requested could not be found.</p>
            <div class="pf-home-actions">
                <Link to="/docs/$" params={{ _splat: "" }} class="pf-home-link">
                    Back to Documentation
                </Link>
            </div>
        </main>
    ),
});
