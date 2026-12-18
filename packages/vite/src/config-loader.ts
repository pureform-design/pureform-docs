import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import type { DocsConfig } from "@pureform-docs/core";

const DEFAULT_CONFIG_FILES = [
    "docs.config.ts",
    "docs.config.mts",
    "docs.config.js",
    "docs.config.mjs",
] as const;

export function findDocsConfigFile(
    rootDir: string,
    explicitPath?: string,
): string | undefined {
    if (explicitPath) {
        const resolved = isAbsolute(explicitPath)
            ? explicitPath
            : resolve(rootDir, explicitPath);
        if (!existsSync(resolved)) {
            throw new Error(
                `[@pureform-docs/vite] Configured docs config file not found: ${resolved}`,
            );
        }
        return resolved;
    }

    for (const candidate of DEFAULT_CONFIG_FILES) {
        const full = resolve(rootDir, candidate);
        if (existsSync(full)) return full;
    }
    return undefined;
}

export async function loadDocsConfigFile(
    filePath: string,
): Promise<Partial<DocsConfig>> {
    const url = `${pathToFileURL(filePath).href}?t=${Date.now()}`;
    const mod = (await import(url)) as {
        default?: Partial<DocsConfig>;
        config?: Partial<DocsConfig>;
    };
    const loaded = mod.default ?? mod.config;
    if (!loaded || typeof loaded !== "object") {
        throw new Error(
            `[@pureform-docs/vite] ${filePath} must default-export a docs config object (e.g. export default defineDocsConfig({ ... }))`,
        );
    }
    return loaded;
}
