import { createBuiltinSearchEngine } from "@pureform-docs/core";
import { createDocsSearchRouteHandlers } from "@pureform-docs/tanstack-start-solid";
import { createFileRoute } from "@tanstack/solid-router";
import { documents } from "virtual:pureform-docs/search";

const engine = createBuiltinSearchEngine();
void engine.index(documents);
const handlers = createDocsSearchRouteHandlers(engine);

export const Route = createFileRoute("/api/search")({
    server: {
        handlers: {
            GET: handlers.GET,
        },
    },
});
