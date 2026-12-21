import type { CommandAction, I18nConfig, VersionsConfig } from "./types.js";
import { getNormalizedVersions, switchVersionUrl } from "./versions.js";

export interface BuiltinCommandActionsOptions {
    readonly enabled?: boolean | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly languages?: readonly string[] | undefined;
    readonly locale?: string | undefined;
    readonly onLocaleChange?: ((locale: string) => void) | undefined;
    readonly baseUrl?: string | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly version?: string | undefined;
    readonly onVersionChange?: ((version: string) => void) | undefined;
    readonly getPathname: () => string;
    readonly navigate: (to: string) => void;
}

/**
 * Case-insensitive match of a command palette action against a search query.
 */
export function matchesCommandAction(
    action: CommandAction,
    query: string,
): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    if (action.title.toLowerCase().includes(q)) return true;
    if (action.description?.toLowerCase().includes(q)) return true;
    if (action.keywords?.some((kw) => kw.toLowerCase().includes(q))) {
        return true;
    }
    return false;
}

/**
 * Filter a list of command palette actions by query.
 */
export function filterCommandActions(
    actions: readonly CommandAction[],
    query: string,
): readonly CommandAction[] {
    return actions.filter((action) => matchesCommandAction(action, query));
}

/**
 * Step the active index in a circular command palette list.
 */
export function stepPaletteIndex(
    current: number,
    delta: number,
    total: number,
): number {
    if (total <= 0) return 0;
    return (((current + delta) % total) + total) % total;
}

/**
 * Toggle the document color scheme (`dark` / `light`) and persist it in `localStorage`.
 */
export function toggleDocumentTheme(): void {
    if (typeof document === "undefined") return;
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    document.documentElement.classList.toggle("light", !nextDark);
    try {
        window.localStorage.setItem(
            "pureform-docs-theme",
            nextDark ? "dark" : "light",
        );
    } catch {
        // Ignore storage failures
    }
}

/**
 * Build the default built-in command palette actions shared across React and Solid bindings:
 * theme toggle, copy page URL, language switcher, and version switcher.
 */
export function buildBuiltinCommandActions(
    options: BuiltinCommandActionsOptions,
): readonly CommandAction[] {
    if (options.enabled === false) return [];

    const isDark =
        typeof document !== "undefined" &&
        document.documentElement.classList.contains("dark");

    const list: CommandAction[] = [
        {
            id: "builtin:toggle-theme",
            title: isDark ? "Switch to light theme" : "Switch to dark theme",
            description: "Toggle color scheme",
            keywords: ["theme", "dark", "light", "mode"],
            group: "Actions",
            onSelect: toggleDocumentTheme,
        },
        {
            id: "builtin:copy-url",
            title: "Copy page URL",
            description: "Copy the current page link to clipboard",
            keywords: ["copy", "link", "url", "share"],
            group: "Actions",
            onSelect: () => {
                if (typeof window === "undefined") return;
                try {
                    void window.navigator.clipboard?.writeText(
                        window.location.href,
                    );
                } catch {
                    // Ignore clipboard failures
                }
            },
        },
    ];

    const langs = options.languages ?? options.i18n?.languages ?? [];
    if (langs.length > 1) {
        for (const lang of langs) {
            if (lang === options.locale) continue;
            list.push({
                id: `builtin:locale:${lang}`,
                title: `Switch language to ${lang}`,
                keywords: ["language", "locale", "i18n", lang],
                group: "Actions",
                onSelect: () => {
                    if (options.onLocaleChange) {
                        options.onLocaleChange(lang);
                    } else {
                        options.navigate(`/${lang}`);
                    }
                },
            });
        }
    }

    const versionsConfig = options.versions;
    const versionList = getNormalizedVersions(versionsConfig);
    if (versionsConfig && versionList.length > 1) {
        const currentVer = options.version ?? versionsConfig.defaultVersion;
        for (const ver of versionList) {
            if (ver.id === currentVer) continue;
            const label = ver.label ?? ver.id;
            list.push({
                id: `builtin:version:${ver.id}`,
                title: `Switch version to ${label}`,
                keywords: ["version", "release", ver.id, label],
                group: "Actions",
                onSelect: () => {
                    if (options.onVersionChange) {
                        options.onVersionChange(ver.id);
                    } else {
                        options.navigate(
                            switchVersionUrl(options.getPathname(), ver.id, {
                                baseUrl: options.baseUrl,
                                i18n: options.i18n,
                                locale: options.locale,
                                versions: versionsConfig,
                            }),
                        );
                    }
                },
            });
        }
    }

    return list;
}
