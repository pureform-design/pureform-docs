import {
    createTanStackStartReactAdapter,
    DocsProvider,
} from "@pureform-docs/tanstack-start-react";
import {
    createRootRoute,
    HeadContent,
    Outlet,
    Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { source } from "virtual:pureform-docs/source";

const adapter = createTanStackStartReactAdapter();

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            { title: "PureForm Docs — TanStack React" },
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
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <Outlet />
                </DocsProvider>
                <Scripts />
            </body>
        </html>
    );
}
