import { getNormalizedVersions, switchVersionUrl } from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { IconButton } from "@pureform/solid/icon-button";
import { Menu } from "@pureform/solid/menu";
import { NativeSelect } from "@pureform/solid/native-select";
import type { JSX } from "@solidjs/web";
import { Check, Moon, Sun, SunMoon } from "lucide";
import { createSignal, For, onSettled, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsClass } from "../styling.js";

export type ThemePreference = "system" | "light" | "dark";

export interface ThemeToggleProps {
    readonly storageKey?: string | undefined;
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

export function ThemeToggle(props: ThemeToggleProps): JSX.Element {
    const key = props.storageKey ?? "pureform-docs-theme";
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const [preference, setPreference] = createSignal<ThemePreference>("system");

    onSettled(() => {
        if (typeof window === "undefined") return;
        const stored = readStoredPreference(key);
        setPreference(stored);
        applyThemePreference(stored);
    });

    const selectPreference = (next: ThemePreference) => {
        setPreference(next);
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
    };

    const themeIcon = () => {
        const pref = preference();
        if (pref === "dark") return Moon;
        if (pref === "light") return Sun;
        return SunMoon;
    };

    const themeLabel = () => {
        const pref = preference();
        if (pref === "dark") return "Theme: Dark";
        if (pref === "light") return "Theme: Light";
        return "Theme: System";
    };

    return (
        <Menu.Root
            class={controlClass()}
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
                aria-label={themeLabel()}
                title={themeLabel()}
                tokens={{ accent: "var(--pf-colors-on-surface-variant)" }}
                icon={<LucideIcon icon={themeIcon()} />}
            />
            <Menu.Positioner>
                <Menu.Content>
                    <Menu.Items
                        items={[
                            {
                                value: "system",
                                label: "System",
                                leadingIcon: <LucideIcon icon={SunMoon} />,
                                trailingIcon:
                                    preference() === "system" ? (
                                        <LucideIcon icon={Check} />
                                    ) : undefined,
                            },
                            {
                                value: "light",
                                label: "Light",
                                leadingIcon: <LucideIcon icon={Sun} />,
                                trailingIcon:
                                    preference() === "light" ? (
                                        <LucideIcon icon={Check} />
                                    ) : undefined,
                            },
                            {
                                value: "dark",
                                label: "Dark",
                                leadingIcon: <LucideIcon icon={Moon} />,
                                trailingIcon:
                                    preference() === "dark" ? (
                                        <LucideIcon icon={Check} />
                                    ) : undefined,
                            },
                        ]}
                    />
                </Menu.Content>
            </Menu.Positioner>
        </Menu.Root>
    );
}

export function LocaleSelect(): JSX.Element {
    const ctx = useDocsContext();
    const controlClass = useDocsClass("docsControl", "pf-docs-control");

    return (
        <Show when={ctx.languages().length > 1}>
            <NativeSelect.Root
                class={controlClass()}
                value={ctx.locale() ?? ctx.languages()[0]}
                onValueChange={(details) => ctx.onLocaleChange(details.value)}
            >
                <NativeSelect.Select aria-label="Select language">
                    <For each={ctx.languages()}>
                        {(lang) => <option value={lang}>{lang}</option>}
                    </For>
                </NativeSelect.Select>
            </NativeSelect.Root>
        </Show>
    );
}

export interface VersionSelectProps {
    readonly onSelect?: ((version: string) => void) | undefined;
}

export function VersionSelect(props: VersionSelectProps): JSX.Element {
    const ctx = useDocsContext();
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const navigate = ctx.adapter.useNavigate();
    const pathname = ctx.adapter.usePathname();

    const list = () => getNormalizedVersions(ctx.versions());

    return (
        <Show when={list().length > 1}>
            <NativeSelect.Root
                class={controlClass()}
                value={ctx.version() ?? ctx.versions()?.defaultVersion}
                onValueChange={(details) => {
                    const nextVersion = details.value;
                    if (props.onSelect) {
                        props.onSelect(nextVersion);
                    } else if (ctx.onVersionChange) {
                        ctx.onVersionChange(nextVersion);
                    } else {
                        const versions = ctx.versions();
                        if (!versions) return;
                        navigate(
                            switchVersionUrl(pathname(), nextVersion, {
                                baseUrl: ctx.baseUrl(),
                                i18n: ctx.i18n(),
                                locale: ctx.locale(),
                                versions,
                            }),
                        );
                    }
                }}
            >
                <NativeSelect.Select aria-label="Select documentation version">
                    <For each={list()}>
                        {(entry) => (
                            <option value={entry.id}>
                                {entry.label ?? entry.id}
                                {entry.deprecated ? " (deprecated)" : ""}
                            </option>
                        )}
                    </For>
                </NativeSelect.Select>
            </NativeSelect.Root>
        </Show>
    );
}
