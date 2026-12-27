import { createConfig } from "@pureform-docs/vite-config/library";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,
    overrides: {
        build: {
            rolldownOptions: {
                onLog(level, log, handler) {
                    if (log.code === "MODULE_LEVEL_DIRECTIVE") return;
                    handler(level, log);
                },
            },
            lib: {
                entry: {
                    index: "src/index.ts",
                },
                formats: ["es"],
                fileName: (format, entryName) =>
                    `${entryName || "react"}.${format === "cjs" ? "cjs" : "mjs"}`,
                name: "React",
            },
        },
    },
});
