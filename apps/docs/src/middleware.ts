import { createDocsMiddleware } from "@pureform-docs/solid-start";
import type { StartMiddleware } from "@solidjs/vite-plugin";

import { docsSource, searchEngine } from "./docs";

const SITE_URL =
    import.meta.env.VITE_SITE_URL ??
    "https://view-prod-8xwbvuad0t.launchpad.dpdns.org";

const docsMiddleware = createDocsMiddleware({
    source: docsSource,
    searchEngine,
    llmsOptions: {
        siteUrl: SITE_URL,
        title: "Pureform Docs",
        description:
            "Framework-agnostic documentation framework built on @pureform and @pureform-mdx.",
    },
    sitemapOptions: {
        siteUrl: SITE_URL,
    },
    feedOptions: {
        siteUrl: SITE_URL,
        title: "Pureform Docs",
        description:
            "Framework-agnostic documentation framework built on @pureform and @pureform-mdx.",
    },
});

const middleware: StartMiddleware = async (event, next) => {
    const response = await docsMiddleware(event, next);
    return response ?? next();
};

export default [middleware] satisfies StartMiddleware[];
