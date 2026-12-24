import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { EmbeddingCache } from "@pureform-docs/core";

interface PersistedEmbeddingCacheFile {
    readonly version: 1;
    readonly entries: Record<string, readonly number[]>;
}

/**
 * File-backed `EmbeddingCache` for Node/Bun build-time indexing.
 * Skips re-embedding unchanged documentation chunks across repeated builds.
 */
export function createFileEmbeddingCache(cachePath: string): EmbeddingCache {
    let loaded = false;
    let dirty = false;
    const entries = new Map<string, Float32Array>();

    const ensureLoaded = async (): Promise<void> => {
        if (loaded) return;
        loaded = true;
        try {
            const raw = await readFile(cachePath, "utf8");
            const parsed = JSON.parse(
                raw,
            ) as Partial<PersistedEmbeddingCacheFile>;
            if (parsed.version === 1 && parsed.entries) {
                for (const [key, values] of Object.entries(parsed.entries)) {
                    if (Array.isArray(values) && values.length > 0) {
                        entries.set(key, Float32Array.from(values));
                    }
                }
            }
        } catch {
            // Missing or unreadable cache starts fresh.
        }
    };

    return {
        async get(key: string): Promise<Float32Array | undefined> {
            await ensureLoaded();
            return entries.get(key);
        },

        async set(key: string, vector: Float32Array): Promise<void> {
            await ensureLoaded();
            entries.set(key, vector);
            dirty = true;
        },

        async flush(): Promise<void> {
            if (!dirty) return;
            await mkdir(path.dirname(cachePath), { recursive: true });
            const serialized: Record<string, readonly number[]> = {};
            for (const [key, vec] of entries.entries()) {
                serialized[key] = Array.from(vec, (n) =>
                    Number(n.toPrecision(6)),
                );
            }
            const payload: PersistedEmbeddingCacheFile = {
                version: 1,
                entries: serialized,
            };
            await writeFile(cachePath, JSON.stringify(payload), "utf8");
            dirty = false;
        },
    };
}
