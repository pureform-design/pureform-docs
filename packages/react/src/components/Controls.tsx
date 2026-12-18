"use client";

import { useMdxTokens } from "@pureform-mdx/react";
import { useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";

export interface ThemeToggleProps {
    readonly mode?: "light" | "dark";
    readonly onToggle?: (next: "light" | "dark") => void;
}

/**
 * Light/dark theme toggle button. Works controlled (`mode` + `onToggle`) or uncontrolled.
 */
export function ThemeToggle(props: ThemeToggleProps): ReactNode {
    const tokens = useMdxTokens();
    const [internal, setInternal] = useState<"light" | "dark">("light");
    const current = props.mode ?? internal;

    const toggle = () => {
        const next = current === "dark" ? "light" : "dark";
        if (props.onToggle) {
            props.onToggle(next);
        } else {
            setInternal(next);
            if (typeof document !== "undefined") {
                document.documentElement.dataset.theme = next;
            }
        }
    };

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={`Switch to ${current === "dark" ? "light" : "dark"} theme`}
            style={{
                background: "transparent",
                border: `1px solid ${tokens.outlineVariant}`,
                borderRadius: "0.375rem",
                color: tokens.onSurface,
                padding: "0.375rem 0.625rem",
                fontSize: "0.8125rem",
                cursor: "pointer",
            }}
        >
            {current === "dark" ? "Light" : "Dark"}
        </button>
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
    const tokens = useMdxTokens();
    const navigate = ctx.adapter.useNavigate();
    const i18n = ctx.i18n;

    if (!i18n || i18n.languages.length <= 1) return null;

    return (
        <select
            aria-label="Select documentation language"
            value={ctx.locale ?? i18n.defaultLanguage}
            onChange={(e) => {
                const next = e.currentTarget.value;
                if (props.onSelect) {
                    props.onSelect(next);
                } else {
                    navigate(`/${next}`);
                }
            }}
            style={{
                background: tokens.surface,
                color: tokens.onSurface,
                border: `1px solid ${tokens.outlineVariant}`,
                borderRadius: "0.375rem",
                padding: "0.375rem 0.5rem",
                fontSize: "0.8125rem",
            }}
        >
            {i18n.languages.map((lang) => (
                <option key={lang} value={lang}>
                    {lang}
                </option>
            ))}
        </select>
    );
}
