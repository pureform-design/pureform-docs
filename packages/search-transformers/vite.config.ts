import { createConfig } from "@pureform-docs/vite-config/library";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,

    overrides: {
        build: {
            lib: {
                entry: {
                    index: "src/index.ts",
                    cache: "src/cache.ts",
                    worker: "src/worker.ts",
                },
                formats: ["es"],
                fileName: (format, entryName) =>
                    `${entryName || "search-transformers"}.${format === "cjs" ? "cjs" : "mjs"}`,
                name: "SearchTransformers",
            },
        },
    },
});
