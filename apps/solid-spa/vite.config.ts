import { pureformDocs } from "@pureform-docs/vite";
import pureform from "@pureform/bundler/vite";
import solid from "@solidjs/vite-plugin";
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
        solid({ extensions: [".mdx", ".md"] }),
    ],
    resolve: {
        conditions: ["solid", "browser", "import", "module", "default"],
    },
});
