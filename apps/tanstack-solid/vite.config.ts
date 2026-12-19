import { pureformDocs } from "@pureform-docs/vite";
import pureform from "@pureform/bundler/vite";
import solid from "@solidjs/vite-plugin";
import { tanstackStart } from "@tanstack/solid-start/plugin/vite";
import { defineConfig } from "vite";

import { codegen } from "./pureform.codegen.ts";

export default defineConfig({
    plugins: [
        pureform(codegen),
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            framework: "solid",
        }),
        tanstackStart(),
        solid({ extensions: [".mdx", ".md"] }),
    ],
});
