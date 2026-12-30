import { createConfig } from "@pureform-docs/vite-config/library";
import { pureformScanner } from "@pureform/bundler/vite";

import packageJson from "./package.json" with { type: "json" };

const DOCS_COMPONENTS = [
    "docsLayout",
    "docsSidebar",
    "docsPageTree",
    "docsPage",
    "docsBreadcrumbs",
    "docsToc",
    "docsFooter",
    "docsControl",
    "docsSearchDialog",
    "docsCodeTabs",
    "docsFeedback",
    "docsPageActions",
    "docsAskAi",
    "docsTypeTable",
] as const;

export default createConfig({
    package: packageJson,
    overrides: {
        plugins: [
            pureformScanner({
                exclude: ["src/styling.ts"],
                keep: DOCS_COMPONENTS,
            }),
        ],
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
