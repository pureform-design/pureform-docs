import { createConfig } from "@pureform-docs/vite-config/library";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,

    overrides: {
        build: {
            lib: {
                entry: {
                    index: "src/index.ts",
                },
                formats: ["es"],
                fileName: (format, entryName) =>
                    `${entryName || "search-minisearch"}.${format === "cjs" ? "cjs" : "mjs"}`,
                name: "SearchMinisearch",
            },
        },
    },
});
