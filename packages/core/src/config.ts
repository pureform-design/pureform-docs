import type { DocsConfig } from "./types.js";

export function defineDocsConfig<T extends DocsConfig>(config: T): T {
    return config;
}
