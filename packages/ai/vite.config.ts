import { createConfig } from "@pureform-docs/vite-config/library";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,

    overrides: {
        build: {
            lib: {
                entry: {
                    index: "src/index.ts",
                    webllm: "src/webllm.ts",
                },
                formats: ["es"],
                fileName: (format, entryName) =>
                    `${entryName || "ai"}.${format === "cjs" ? "cjs" : "mjs"}`,
                name: "PureformDocsAi",
            },
        },
    },
});
