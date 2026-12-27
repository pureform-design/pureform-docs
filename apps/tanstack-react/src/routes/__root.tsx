import {
    createTanStackRouterReactAdapter,
    DocsProvider,
} from "@pureform-docs/tanstack-router-react";
import { PureformProvider } from "@pureform/react-web";
import {
    createRootRoute,
    HeadContent,
    Outlet,
    Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { source } from "virtual:pureform-docs/source";

import { registry } from "../../.pureform";

import pureformCssUrl from "../../.pureform/styles.css?url";
import appCssUrl from "../styles.css?url";

const adapter = createTanStackRouterReactAdapter();

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            { title: "Pureform Docs — TanStack React" },
        ],
        links: [
            { rel: "stylesheet", href: pureformCssUrl },
            { rel: "stylesheet", href: appCssUrl },
        ],
    }),
    component: RootComponent,
});

function RootComponent(): ReactNode {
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
