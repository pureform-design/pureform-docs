import {
    createTanStackRouterSolidAdapter,
    DocsProvider,
} from "@pureform-docs/tanstack-router-solid";
import { PureformProvider } from "@pureform/solid-web";
import {
    createRootRoute,
    HeadContent,
    Outlet,
    Scripts,
} from "@tanstack/solid-router";
import { source } from "virtual:pureform-docs/source";

import { registry } from "../../.pureform";

import pureformCssUrl from "../../.pureform/styles.css?url";
import appCssUrl from "../styles.css?url";

const adapter = createTanStackRouterSolidAdapter();

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            { title: "Pureform Docs — TanStack Solid" },
        ],
        links: [
            { rel: "stylesheet", href: pureformCssUrl },
            { rel: "stylesheet", href: appCssUrl },
        ],
    }),
    component: RootComponent,
});

function RootComponent() {
    return (
        <html lang="en">
            <head>
                <HeadContent />
            </head>
            <body>
                <PureformProvider registry={registry}>
                    <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                        <Outlet />
                    </DocsProvider>
                </PureformProvider>
                <Scripts />
            </body>
        </html>
    );
}
