import { pureformDocs } from "@pureform-docs/vite";
import solid from "@solidjs/vite-plugin";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            mdx: {
                framework: "solid",
            },
            llms: {
                title: "PureForm Docs",
                description:
                    "Framework-agnostic documentation framework built on @pureform and @pureform-mdx.",
            },
        }),
        tanstackRouter({
            target: "solid",
            autoCodeSplitting: true,
        }),
        solid({
            extensions: [".mdx", ".md"],
            start: {
                middleware: "./src/middleware.ts",
                serverRenderSetup: "./src/setup.tsx",
                nodeServer: true,
            },
            ssr: true,
        }),
    ],
    server: {
        port: 3000,
    },
    build: {
        target: "esnext",
        assetsInlineLimit: 0,
    },
});
