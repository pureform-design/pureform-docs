import { pureformDocs } from "@pureform-docs/vite";
import solid from "@solidjs/vite-plugin";
import { tanstackStart } from "@tanstack/solid-start/plugin/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            framework: "solid",
        }),
        tanstackStart(),
        solid({ extensions: [".mdx", ".md"] }),
    ],
});
