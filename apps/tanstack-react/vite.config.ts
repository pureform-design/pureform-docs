import { pureformDocs } from "@pureform-docs/vite";
import pureform from "@pureform/bundler/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { codegen } from "./pureform.codegen.ts";

export default defineConfig({
    plugins: [
        pureform(codegen),
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            framework: "react",
        }),
        tanstackStart(),
        react(),
    ],
});
