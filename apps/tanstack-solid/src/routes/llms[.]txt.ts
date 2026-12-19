import { createDocsLlmsRouteHandlers } from "@pureform-docs/tanstack-start-solid";
import { createFileRoute } from "@tanstack/solid-router";
import { source } from "virtual:pureform-docs/source";

const handlers = createDocsLlmsRouteHandlers(source, {
    title: "Pureform Docs",
    description: "TanStack Start Solid 2 verification site",
});

export const Route = createFileRoute("/llms.txt")({
    server: {
        handlers: {
            GET: handlers.GET,
        },
    },
});
