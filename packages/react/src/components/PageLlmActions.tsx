"use client";

import {
    buildLlmProviderLinks,
    buildPageMarkdownUrl,
    type LlmProviderPreset,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Button } from "@pureform/react/button";
import { Check, Copy, ExternalLink } from "lucide";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const PAGE_ACTIONS_SLOTS = {
    root: "pf-docs-page-actions",
    link: "pf-docs-page-actions-link",
} as const;

export interface PageLlmActionsProps {
    /** Raw markdown content for the current page. When omitted, `markdownUrl` is fetched on click. */
    readonly markdown?: string | undefined;
    /** Explicit `.mdx` / markdown URL override. Defaults to `buildPageMarkdownUrl(pageUrl)`. */
    readonly markdownUrl?: string | undefined;
    /** Page pathname override (defaults to current router pathname). */
    readonly pageUrl?: string | undefined;
    /** Absolute site origin override (defaults to `window.location.origin` in the browser). */
    readonly siteUrl?: string | undefined;
    /** Optional page title passed to LLM provider prompt templates. */
    readonly title?: string | undefined;
    /** Custom LLM provider list. Defaults to ChatGPT and Claude. */
    readonly providers?: readonly LlmProviderPreset[] | undefined;
    /** Set to `false` to hide external "Open in ..." provider links. Defaults to `true`. */
    readonly showProviders?: boolean | undefined;
    /** Label for the copy button. Defaults to `"Copy Markdown"`. */
    readonly copyLabel?: string | undefined;
    /** Label shown after copying. Defaults to `"Copied"`. */
    readonly copiedLabel?: string | undefined;
}

/**
 * Page-level LLM actions bar: one-click "Copy Markdown" plus "Open in ChatGPT"
 * / "Open in Claude" deep links.
 */
export function PageLlmActions(props: PageLlmActionsProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsPageActions", PAGE_ACTIONS_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const [copied, setCopied] = useState(false);
    const [copying, setCopying] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
    );

    useEffect(() => {
        return () => {
            if (timerRef.current !== undefined) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    const effectivePageUrl = props.pageUrl ?? pathname;
    const effectiveSiteUrl =
        props.siteUrl ??
        ctx.siteUrl ??
        (typeof window !== "undefined" ? window.location.origin : undefined);

    const resolvedMarkdownUrl = useMemo(
        () =>
            props.markdownUrl ??
            buildPageMarkdownUrl(effectivePageUrl, {
                siteUrl: effectiveSiteUrl,
            }),
        [props.markdownUrl, effectivePageUrl, effectiveSiteUrl],
    );

    const providerLinks = useMemo(() => {
        if (props.showProviders === false) return [];
        return buildLlmProviderLinks({
            markdownUrl: resolvedMarkdownUrl,
            pageTitle: props.title,
            providers: props.providers,
        });
    }, [
        props.showProviders,
        resolvedMarkdownUrl,
        props.title,
        props.providers,
    ]);

    const handleCopy = useCallback(async () => {
        if (copying) return;
        setCopying(true);
        try {
            let content = props.markdown;
            if (content === undefined) {
                const res = await fetch(resolvedMarkdownUrl);
                if (!res.ok) {
                    throw new Error(`Failed to fetch markdown (${res.status})`);
                }
                content = await res.text();
            }
            if (typeof navigator !== "undefined" && navigator.clipboard) {
                await navigator.clipboard.writeText(content);
            }
            setCopied(true);
            if (timerRef.current !== undefined) {
                clearTimeout(timerRef.current);
            }
            timerRef.current = setTimeout(() => setCopied(false), 2000);
        } finally {
            setCopying(false);
        }
    }, [copying, props.markdown, resolvedMarkdownUrl]);

    return (
        <div className={slots.root} role="group" aria-label="Page LLM actions">
            <Button
                variant="outlined"
                size="small"
                disabled={copying}
                icon={<LucideIcon icon={copied ? Check : Copy} size={14} />}
                label={
                    copied
                        ? (props.copiedLabel ?? "Copied")
                        : (props.copyLabel ?? "Copy Markdown")
                }
                onClick={() => void handleCopy()}
            />
            {providerLinks.map((provider) => (
                <a
                    key={provider.id}
                    href={provider.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={slots.link}
                >
                    <span>{provider.label}</span>
                    <LucideIcon icon={ExternalLink} size={12} />
                </a>
            ))}
        </div>
    );
}
