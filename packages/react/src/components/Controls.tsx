"use client";

import { getNormalizedVersions, switchVersionUrl } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { IconButton } from "@pureform/react/icon-button";
import { Menu } from "@pureform/react/menu";
import { NativeSelect } from "@pureform/react/native-select";
import { Check, Moon, Sun, SunMoon } from "lucide";
import { useEffect, useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsClass } from "../styling.js";

export type ThemePreference = "system" | "light" | "dark";

export interface ThemeToggleProps {
    readonly mode?: ThemePreference;
    readonly onToggle?: (next: ThemePreference) => void;
    readonly storageKey?: string;
}

function applyThemePreference(pref: ThemePreference): void {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("dark", pref === "dark");
    root.classList.toggle("light", pref === "light");
    if (pref === "system") {
        delete root.dataset.colorScheme;
    } else {
        root.dataset.colorScheme = pref;
    }
}

function readStoredPreference(storageKey: string): ThemePreference {
    if (typeof window === "undefined") return "system";
    try {
        const stored = window.localStorage.getItem(storageKey);
        if (stored === "dark" || stored === "light") return stored;
    } catch {
        // Ignore storage errors in private browsing.
    }
    return "system";
}

/**
 * Theme menu button (`System` / `Light` / `Dark`). Works controlled (`mode` + `onToggle`) or uncontrolled.
 */
export function ThemeToggle(props: ThemeToggleProps): ReactNode {
    const key = props.storageKey ?? "pureform-docs-theme";
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const [internal, setInternal] = useState<ThemePreference>("system");
    const current = props.mode ?? internal;

    useEffect(() => {
        if (props.mode !== undefined || typeof window === "undefined") return;
        const stored = readStoredPreference(key);
        setInternal(stored);
        applyThemePreference(stored);
    }, [key, props.mode]);

    const selectPreference = (next: ThemePreference) => {
        if (props.onToggle) {
            props.onToggle(next);
        } else {
            setInternal(next);
            applyThemePreference(next);
            if (typeof window !== "undefined") {
                try {
                    if (next === "system") {
                        window.localStorage.removeItem(key);
                    } else {
                        window.localStorage.setItem(key, next);
                    }
                } catch {
                    // Ignore storage errors in private browsing.
                }
            }
        }
    };

    const themeIcon =
        current === "dark" ? Moon : current === "light" ? Sun : SunMoon;
    const themeLabel =
        current === "dark"
            ? "Theme: Dark"
            : current === "light"
              ? "Theme: Light"
              : "Theme: System";

    return (
        <Menu.Root
            className={controlClass}
            onSelect={(details) => {
                const value = details.value;
                if (
                    value === "system" ||
                    value === "light" ||
                    value === "dark"
                ) {
                    selectPreference(value);
                }
            }}
        >
            <Menu.Trigger
                as={IconButton}
                type="button"
                variant="standard"
                aria-label={themeLabel}
                title={themeLabel}
                tokens={{ accent: "var(--pf-colors-on-surface-variant)" }}
                icon={<LucideIcon icon={themeIcon} />}
            />
            <Menu.Positioner>
                <Menu.Content>
                    <Menu.ItemEntry
                        item={{
                            value: "system",
                            label: "System",
                            leadingIcon: <LucideIcon icon={SunMoon} />,
                            trailingIcon:
                                current === "system" ? (
                                    <LucideIcon icon={Check} />
                                ) : undefined,
                        }}
                    />
                    <Menu.ItemEntry
                        item={{
                            value: "light",
                            label: "Light",
                            leadingIcon: <LucideIcon icon={Sun} />,
                            trailingIcon:
                                current === "light" ? (
                                    <LucideIcon icon={Check} />
                                ) : undefined,
                        }}
                    />
                    <Menu.ItemEntry
                        item={{
                            value: "dark",
                            label: "Dark",
                            leadingIcon: <LucideIcon icon={Moon} />,
                            trailingIcon:
                                current === "dark" ? (
                                    <LucideIcon icon={Check} />
                                ) : undefined,
                        }}
                    />
                </Menu.Content>
            </Menu.Positioner>
        </Menu.Root>
    );
}

export interface LocaleSelectProps {
    readonly onSelect?: (locale: string) => void;
}

/**
 * Locale selector rendered when `DocsProvider` has an `i18n` config with multiple languages.
 */
export function LocaleSelect(props: LocaleSelectProps): ReactNode {
    const ctx = useDocsContext();
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const navigate = ctx.adapter.useNavigate();
    const i18n = ctx.i18n;

    if (!i18n || i18n.languages.length <= 1) return null;

    return (
        <NativeSelect.Root
            className={controlClass}
            value={ctx.locale ?? i18n.defaultLanguage}
            onValueChange={(details) => {
                if (props.onSelect) {
                    props.onSelect(details.value);
                } else {
                    navigate(`/${details.value}`);
                }
            }}
        >
            <NativeSelect.Select aria-label="Select documentation language">
                {i18n.languages.map((lang) => (
                    <option key={lang} value={lang}>
                        {lang}
                    </option>
                ))}
            </NativeSelect.Select>
        </NativeSelect.Root>
    );
}

export interface VersionSelectProps {
    readonly onSelect?: ((version: string) => void) | undefined;
}

/**
 * Version selector rendered when `DocsProvider` has a `versions` config with multiple versions.
 */
export function VersionSelect(props: VersionSelectProps): ReactNode {
    const ctx = useDocsContext();
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const navigate = ctx.adapter.useNavigate();
    const pathname = ctx.adapter.usePathname();
    const versions = ctx.versions;

    const list = getNormalizedVersions(versions);
    if (!versions || list.length <= 1) return null;

    const current = ctx.version ?? versions.defaultVersion;

    return (
        <NativeSelect.Root
            className={controlClass}
            value={current}
            onValueChange={(details) => {
                const nextVersion = details.value;
                if (props.onSelect) {
                    props.onSelect(nextVersion);
                } else if (ctx.onVersionChange) {
                    ctx.onVersionChange(nextVersion);
                } else {
                    navigate(
                        switchVersionUrl(pathname(), nextVersion, {
                            baseUrl: ctx.baseUrl,
                            i18n: ctx.i18n,
                            locale: ctx.locale,
                            versions,
                        }),
                    );
                }
            }}
        >
            <NativeSelect.Select aria-label="Select documentation version">
                {list.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                        {entry.label ?? entry.id}
                        {entry.deprecated ? " (deprecated)" : ""}
                    </option>
                ))}
            </NativeSelect.Select>
        </NativeSelect.Root>
    );
}
