import { createConfig } from "@pureform-docs/vite-config/library";
import { pureformScanner } from "@pureform/bundler/vite";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,
    overrides: {
        plugins: [pureformScanner()],
        oxc: false,
        build: {
            minify: false,
            rolldownOptions: {
                transform: {
                    jsx: "preserve",
                },
            },
            lib: {
                entry: {
                    index: "src/index.tsx",
                    "tanstack-router": "src/tanstack-router.tsx",
                    "solid-router": "src/solid-router.tsx",
                },
                formats: ["es"],
                fileName: (_format, entryName) => `${entryName || "index"}.jsx`,
            },
        },
    },
});
