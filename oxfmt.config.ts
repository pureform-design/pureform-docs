import baseConfig from "@pureform-docs/oxfmt-config/base";
import { defineConfig } from "oxfmt";

export default defineConfig({
    ...baseConfig,
    ignorePatterns: [
        "./**/__generated__/**/*",
        "./**/gen/**/*",
        "./**/routeTree.gen.ts",
        "./**/styled-system/**/*",
        "**/.pureform/**",
        "./**/.cache/**/*",
        "./**/.git/**/*",
        "./**/node_modules/**/*",
        "./**/dist/**/*",
        "./**/build/**/*",
        "./**/coverage/**/*",
        "**/bun.lock",
        "**/tsconfig.json",
        "**/tsconfig.tsbuildinfo",
        "**/*.tsbuildinfo",
        ".omni/**/*.*",
        "**/CHANGELOG.md",
        "**/*.mdx",
    ],
    overrides: [
        {
            files: ["**.yaml", "**.yml"],
            options: {
                tabWidth: 2,
            },
        },
        {
            files: ["package.json"],
            options: {
                tabWidth: 4,
            },
        },
    ],
});
