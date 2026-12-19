import { pureformDocs } from "@pureform-docs/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            framework: "react",
        }),
        tanstackStart(),
        react(),
    ],
});
