import pandacss from "@pandacss/vite";
import { createTransformersHybridSearchEngine } from "@pureform-docs/search-transformers";
import { createFileEmbeddingCache } from "@pureform-docs/search-transformers/cache";
import { pureformDocs } from "@pureform-docs/vite";
import pureform from "@pureform/bundler/vite";
import { serverFunctions } from "@solidjs/prerender/integration";
import solid from "@solidjs/vite-plugin";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { prerender } from "prerender-crawler/vite";
import { defineConfig } from "vite";

import { codegen } from "./pureform.codegen.ts";

const siteUrl =
    process.env.VITE_SITE_URL ??
    "https://view-prod-8xwbvuad0t.launchpad.dpdns.org";

export default defineConfig({
    plugins: [
        pureform(codegen),
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            siteUrl,
            title: "Pureform Docs",
            editSource: {
                provider: "github",
                owner: "pureform-design",
                repo: "pureform-docs",
                branch: "main",
                dir: "apps/docs/content/docs",
            },
            linkCheck: {
                onBrokenLinks: "error",
            },
            codeLinks: {
                validate: {
                    onInvalidCite: "error",
                },
            },
            sitemap: true,
            feed: true,
            og: {
                siteName: "Pureform Docs",
            },
            search: {
                engine: createTransformersHybridSearchEngine({
                    semanticOptions: {
                        cache: createFileEmbeddingCache(
                            "node_modules/.cache/pureform-docs/search-embeddings.json",
                        ),
                    },
                }),
            },
            llms: {
                title: "Pureform Docs",
                description:
                    "Framework-agnostic documentation framework built on @pureform and @pureform-mdx.",
            },
        }),
        tanstackRouter({
            target: "solid",
            autoCodeSplitting: true,
        }),
        pandacss({
            transform: true,
        }),
        solid({
            extensions: [".mdx", ".md"],
            start: {
                middleware: "./src/middleware.ts",
                serverRenderSetup: "./src/setup.tsx",
                renderMode: "async",
                nodeServer: true,
            },
            ssr: true,
            serverFunctions: true,
        }),
        prerender({
            mode: "static",
            integrations: [serverFunctions()],
        }),
    ],
    resolve: {
        tsconfigPaths: true,
    },
    server: {
        port: 3000,
    },
    build: {
        target: "esnext",
        assetsInlineLimit: 0,
    },
});
