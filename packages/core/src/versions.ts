import {
    buildPageUrl,
    extractLocaleFromSegments,
    normalizeBaseUrl,
} from "./i18n.js";
import {
    DocsSourceError,
    type DocsVersionInfo,
    type I18nConfig,
    type VersionsConfig,
} from "./types.js";

export function normalizeVersionInfo(
    entry: string | DocsVersionInfo,
): DocsVersionInfo {
    return typeof entry === "string" ? { id: entry, label: entry } : entry;
}

export function getNormalizedVersions(
    versions?: VersionsConfig,
): readonly DocsVersionInfo[] {
    if (!versions) return [];
    return versions.versions.map(normalizeVersionInfo);
}

export function getVersionIds(versions?: VersionsConfig): readonly string[] {
    return getNormalizedVersions(versions).map((v) => v.id);
}

export function validateVersionsConfig(versions: VersionsConfig): void {
    const ids = getVersionIds(versions);
    if (ids.length === 0) {
        throw new DocsSourceError(
            "INVALID_VERSIONS_CONFIG",
            "versions.versions must contain at least one version",
        );
    }
    const seen = new Set<string>();
    for (const id of ids) {
        if (!id.trim()) {
            throw new DocsSourceError(
                "INVALID_VERSIONS_CONFIG",
                "versions.versions entries must have non-empty ids",
            );
        }
        if (seen.has(id)) {
            throw new DocsSourceError(
                "INVALID_VERSIONS_CONFIG",
                `Duplicate version id "${id}" in versions.versions`,
            );
        }
        seen.add(id);
    }
    if (!seen.has(versions.defaultVersion)) {
        throw new DocsSourceError(
            "INVALID_VERSIONS_CONFIG",
            `versions.defaultVersion "${versions.defaultVersion}" must be included in versions.versions`,
        );
    }
}

export function resolveVersion(
    requestedVersion: string | undefined,
    versions?: VersionsConfig,
): string | undefined {
    if (!versions) return undefined;
    const ids = getVersionIds(versions);
    if (requestedVersion && ids.includes(requestedVersion)) {
        return requestedVersion;
    }
    return versions.defaultVersion;
}

export function extractVersionFromSegments(
    segments: readonly string[],
    versions?: VersionsConfig,
): {
    readonly version: string | undefined;
    readonly rest: readonly string[];
} {
    if (!versions || segments.length === 0) {
        return { version: versions?.defaultVersion, rest: segments };
    }
    const ids = getVersionIds(versions);
    const first = segments[0];
    if (first !== undefined && ids.includes(first)) {
        return { version: first, rest: segments.slice(1) };
    }
    return { version: versions.defaultVersion, rest: segments };
}

export interface SwitchVersionUrlOptions {
    readonly baseUrl?: string | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly locale?: string | undefined;
    readonly versions: VersionsConfig;
}

/**
 * Rewrite `currentPathname` to point to the equivalent page under `targetVersion`,
 * preserving any active locale and page slug segments.
 */
export function switchVersionUrl(
    currentPathname: string,
    targetVersion: string,
    options: SwitchVersionUrlOptions,
): string {
    const cleanPath = currentPathname.split(/[?#]/)[0] ?? "/";
    const rawSegments = cleanPath.split("/").filter(Boolean);
    const normalizedBase = normalizeBaseUrl(options.baseUrl ?? "/docs");
    const baseSegments = normalizedBase
        ? normalizedBase.slice(1).split("/").filter(Boolean)
        : [];

    let cursor: readonly string[] = rawSegments;
    let detectedLocale = options.locale;
    if (options.i18n) {
        const extracted = extractLocaleFromSegments(cursor, options.i18n);
        if (
            cursor.length > 0 &&
            extracted.rest.length !== cursor.length &&
            extracted.locale
        ) {
            detectedLocale = extracted.locale;
            cursor = extracted.rest;
        }
    }

    // Strip baseUrl prefix if present
    if (
        baseSegments.length > 0 &&
        baseSegments.every((seg, i) => cursor[i] === seg)
    ) {
        cursor = cursor.slice(baseSegments.length);
    }

    // Strip current version segment if present
    const versionIds = getVersionIds(options.versions);
    if (cursor.length > 0 && cursor[0] && versionIds.includes(cursor[0])) {
        cursor = cursor.slice(1);
    }

    return buildPageUrl(
        normalizedBase || "/docs",
        cursor,
        detectedLocale,
        options.i18n,
        targetVersion,
        options.versions,
    );
}
