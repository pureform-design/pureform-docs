import { createDocsLlmsRouteHandlers } from "@pureform-docs/tanstack-start-react";
import { createFileRoute } from "@tanstack/react-router";
import { source } from "virtual:pureform-docs/source";

const handlers = createDocsLlmsRouteHandlers(source, {
    title: "PureForm Docs",
    description: "TanStack Start React verification site",
});

export const Route = createFileRoute("/llms.txt")({
    server: {
        handlers: {
            GET: handlers.GET,
        },
    },
});
