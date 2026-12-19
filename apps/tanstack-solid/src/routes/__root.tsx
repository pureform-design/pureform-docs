import {
    createTanStackStartSolidAdapter,
    DocsProvider,
} from "@pureform-docs/tanstack-start-solid";
import { HydrationScript } from "@solidjs/web";
import {
    createRootRoute,
    HeadContent,
    Outlet,
    Scripts,
} from "@tanstack/solid-router";
import { source } from "virtual:pureform-docs/source";

const adapter = createTanStackStartSolidAdapter();

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            { title: "PureForm Docs — TanStack Solid" },
        ],
    }),
    component: RootComponent,
});

function RootComponent() {
    return (
        <html lang="en">
            <head>
                <HydrationScript />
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
