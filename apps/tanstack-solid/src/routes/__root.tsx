import {
    createTanStackStartSolidAdapter,
    DocsProvider,
} from "@pureform-docs/tanstack-start-solid";
import { PureformProvider } from "@pureform/solid";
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
import resetCssUrl from "@pureform/css-adapter/reset.css?url";

const adapter = createTanStackStartSolidAdapter();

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
            { rel: "stylesheet", href: resetCssUrl },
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
