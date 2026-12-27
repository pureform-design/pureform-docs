"use client";

import { usePureform } from "@pureform/react-web";
import type { AnyWebRegistry } from "@pureform/styling-web";
import { useMemo } from "react";

type SlotValue = string | { readonly class?: string | undefined } | undefined;

interface StaticRegistryEntry {
    readonly kind: "static";
    readonly factory: (
        selection?: Record<string, unknown>,
    ) => string | Record<string, SlotValue>;
}

const joinClasses = (...parts: ReadonlyArray<string | undefined>): string =>
    parts.filter(Boolean).join(" ");

const extractClass = (value: SlotValue): string | undefined =>
    typeof value === "string" ? value : value?.class;

function lookupStaticEntry(
    registry: AnyWebRegistry | undefined,
    name: string,
): StaticRegistryEntry | undefined {
    if (!registry?.has(name)) return undefined;
    const entry = registry.entry(name) as
        | { readonly kind?: string; readonly factory?: unknown }
        | undefined;
    if (entry?.kind === "static" && typeof entry.factory === "function") {
        return entry as StaticRegistryEntry;
    }
    return undefined;
}

export function useDocsSlots<T extends Record<string, string>>(
    name: string,
    fallbacks: T,
): T {
    const { registry } = usePureform();
    return useMemo(() => {
        const entry = lookupStaticEntry(registry, name);
        if (!entry) return fallbacks;
        const resolved = entry.factory({});
        if (typeof resolved !== "object" || resolved === null) {
            return fallbacks;
        }
        const merged: Record<string, string> = {};
        for (const [slot, fallback] of Object.entries(fallbacks)) {
            merged[slot] = joinClasses(fallback, extractClass(resolved[slot]));
        }
        return merged as T;
    }, [registry, name, fallbacks]);
}

export function useDocsClass(name: string, fallback: string): string {
    const { registry } = usePureform();
    return useMemo(() => {
        const entry = lookupStaticEntry(registry, name);
        if (!entry) return fallback;
        const resolved = entry.factory({});
        const cls =
            typeof resolved === "string"
                ? resolved
                : typeof resolved === "object" && resolved !== null
                  ? extractClass(resolved.root)
                  : undefined;
        return joinClasses(fallback, cls);
    }, [registry, name, fallback]);
}
