import { createConfig } from "@pureform-docs/vite-config/library";
import { pureformScanner } from "@pureform/bundler/vite";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,
    overrides: {
        plugins: [pureformScanner()],
        build: {
            rolldownOptions: {
                onLog(level, log, handler) {
                    if (log.code === "MODULE_LEVEL_DIRECTIVE") return;
                    handler(level, log);
                },
            },
            lib: {
                entry: {
                    index: "src/index.tsx",
                },
                formats: ["es"],
                fileName: (format, entryName) =>
                    `${entryName || "index"}.${format === "cjs" ? "cjs" : "mjs"}`,
                name: "TanstackRouterReact",
            },
        },
    },
});
