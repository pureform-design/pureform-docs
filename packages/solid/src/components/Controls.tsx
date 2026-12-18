import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface ThemeToggleProps {
    readonly storageKey?: string | undefined;
}

export function ThemeToggle(props: ThemeToggleProps): JSX.Element {
    const tokens = useMdxTokens();
    const key = props.storageKey ?? "pureform-docs-theme";
    const [scheme, setScheme] = createSignal<"light" | "dark">("light");

    createEffect(
        () => undefined,
        () => {
            if (typeof window === "undefined") return;
            const stored = window.localStorage.getItem(key);
            const initial: "light" | "dark" =
                stored === "dark" || stored === "light"
                    ? stored
                    : document.documentElement.dataset.colorScheme === "dark"
                      ? "dark"
                      : "light";
            setScheme(initial);
            document.documentElement.dataset.colorScheme = initial;
        },
    );

    const toggle = () => {
        const next = scheme() === "dark" ? "light" : "dark";
        setScheme(next);
        if (typeof window !== "undefined") {
            document.documentElement.dataset.colorScheme = next;
            window.localStorage.setItem(key, next);
        }
    };

    return (
        <button
            type="button"
            aria-label={`Switch to ${scheme() === "dark" ? "light" : "dark"} theme`}
            onClick={toggle}
            style={{
                padding: "0.375rem 0.625rem",
                "border-radius": "0.375rem",
                border: `1px solid ${tokens().outlineVariant}`,
                "background-color": tokens().surfaceContainerLow,
                color: tokens().onSurface,
                "font-size": "0.8125rem",
                cursor: "pointer",
            }}
        >
            {scheme() === "dark" ? "Light" : "Dark"}
        </button>
    );
}

export function LocaleSelect(): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();

    return (
        <Show when={ctx.languages().length > 1}>
            <select
                aria-label="Select language"
                value={ctx.locale() ?? ctx.languages()[0]}
                onChange={(event) =>
                    ctx.onLocaleChange(event.currentTarget.value)
                }
                style={{
                    padding: "0.375rem 0.5rem",
                    "border-radius": "0.375rem",
                    border: `1px solid ${tokens().outlineVariant}`,
                    "background-color": tokens().surfaceContainerLow,
                    color: tokens().onSurface,
                    "font-size": "0.8125rem",
                }}
            >
                <For each={ctx.languages()}>
                    {(lang) => <option value={lang}>{lang}</option>}
                </For>
            </select>
        </Show>
    );
}
