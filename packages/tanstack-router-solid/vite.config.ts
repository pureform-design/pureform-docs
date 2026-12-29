import { createConfig } from "@pureform-docs/vite-config/library";
import { pureformScanner } from "@pureform/bundler/vite";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,
    overrides: {
        plugins: [pureformScanner()],
        oxc: false,
        build: {
            rolldownOptions: {
                transform: { jsx: "preserve" },
                output: { chunkFileNames: "[name]-[hash].jsx" },
            },
            minify: false,
            lib: {
                entry: {
                    index: "src/index.tsx",
                },
                formats: ["es"],
                fileName: (_format, entryName) => `${entryName || "index"}.jsx`,
            },
        },
    },
});
