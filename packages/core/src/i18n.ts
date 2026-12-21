import {
    DocsSourceError,
    type I18nConfig,
    type VersionsConfig,
} from "./types.js";

export function validateI18nConfig(i18n: I18nConfig): void {
    if (i18n.languages.length === 0) {
        throw new DocsSourceError(
            "INVALID_I18N_CONFIG",
            "i18n.languages must contain at least one language",
        );
    }
    if (!i18n.languages.includes(i18n.defaultLanguage)) {
        throw new DocsSourceError(
            "INVALID_I18N_CONFIG",
            `i18n.defaultLanguage "${i18n.defaultLanguage}" must be included in i18n.languages`,
        );
    }
}

export function normalizeBaseUrl(baseUrl?: string): string {
    if (!baseUrl || baseUrl === "/") return "";
    const trimmed = baseUrl.replace(/^\/+|\/+$/g, "");
    return trimmed ? `/${trimmed}` : "";
}

export function buildPageUrl(
    baseUrl: string,
    slugs: readonly string[],
    locale?: string,
    i18n?: I18nConfig,
    version?: string,
    versions?: VersionsConfig,
): string {
    const normalizedBase = normalizeBaseUrl(baseUrl);
    const hideLocale = i18n?.hideLocale ?? "default-locale";
    const includeLocale =
        locale !== undefined &&
        i18n !== undefined &&
        (hideLocale === "always" ||
            (hideLocale === "default-locale" &&
                locale !== i18n.defaultLanguage));

    const hideVersion = versions?.hideVersion ?? "default-version";
    const includeVersion =
        version !== undefined &&
        versions !== undefined &&
        (hideVersion === "never" ||
            (hideVersion === "default-version" &&
                version !== versions.defaultVersion));

    const parts: string[] = [];
    if (includeLocale) {
        parts.push(locale);
    }
    if (normalizedBase) {
        parts.push(normalizedBase.slice(1));
    }
    if (includeVersion) {
        parts.push(version);
    }
    for (const segment of slugs) {
        if (segment) parts.push(segment);
    }
    return parts.length === 0 ? "/" : `/${parts.join("/")}`;
}

export function resolveLocale(
    requestedLocale: string | undefined,
    i18n?: I18nConfig,
): string | undefined {
    if (!i18n) return undefined;
    if (requestedLocale && i18n.languages.includes(requestedLocale)) {
        return requestedLocale;
    }
    return i18n.defaultLanguage;
}

export function extractLocaleFromSegments(
    segments: readonly string[],
    i18n?: I18nConfig,
): { readonly locale: string | undefined; readonly rest: readonly string[] } {
    if (!i18n || segments.length === 0) {
        return { locale: i18n?.defaultLanguage, rest: segments };
    }
    const first = segments[0];
    if (first !== undefined && i18n.languages.includes(first)) {
        return { locale: first, rest: segments.slice(1) };
    }
    return { locale: i18n.defaultLanguage, rest: segments };
}
