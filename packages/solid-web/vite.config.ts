import { createConfig } from "@pureform-docs/vite-config/library";
import { pureformScanner } from "@pureform/bundler/vite";

import packageJson from "./package.json" with { type: "json" };

export default createConfig({
    package: packageJson,
    overrides: {
        plugins: [pureformScanner({ exclude: ["src/styling.ts"] })],
        oxc: false,
        build: {
            rolldownOptions: {
                transform: { jsx: "preserve" },
                output: { chunkFileNames: "[name]-[hash].jsx" },
            },
            minify: false,
            lib: {
                entry: {
                    index: "src/index.ts",
                },
                formats: ["es"],
                fileName: (_format, entryName) => `${entryName || "index"}.jsx`,
            },
        },
    },
});
