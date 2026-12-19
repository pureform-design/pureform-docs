"use client";

import { useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsClass } from "../styling.js";

export interface ThemeToggleProps {
    readonly mode?: "light" | "dark";
    readonly onToggle?: (next: "light" | "dark") => void;
}

/**
 * Light/dark theme toggle button. Works controlled (`mode` + `onToggle`) or uncontrolled.
 */
export function ThemeToggle(props: ThemeToggleProps): ReactNode {
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const [internal, setInternal] = useState<"light" | "dark">("light");
    const current = props.mode ?? internal;

    const toggle = () => {
        const next = current === "dark" ? "light" : "dark";
        if (props.onToggle) {
            props.onToggle(next);
        } else {
            setInternal(next);
            if (typeof document !== "undefined") {
                document.documentElement.dataset.colorScheme = next;
            }
        }
    };

    return (
        <button
            type="button"
            className={controlClass}
            onClick={toggle}
            aria-label={`Switch to ${current === "dark" ? "light" : "dark"} theme`}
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
    const controlClass = useDocsClass("docsControl", "pf-docs-control");
    const navigate = ctx.adapter.useNavigate();
    const i18n = ctx.i18n;

    if (!i18n || i18n.languages.length <= 1) return null;

    return (
        <select
            className={controlClass}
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
        >
            {i18n.languages.map((lang) => (
                <option key={lang} value={lang}>
                    {lang}
                </option>
            ))}
        </select>
    );
}
