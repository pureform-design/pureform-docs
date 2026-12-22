import {
    buildLlmProviderLinks,
    buildPageMarkdownUrl,
    type LlmProviderPreset,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Button } from "@pureform/solid/button";
import type { JSX } from "@solidjs/web";
import { Check, Copy, ExternalLink } from "lucide";
import { createMemo, createSignal, For, onCleanup } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const PAGE_ACTIONS_SLOTS = {
    root: "pf-docs-page-actions",
    link: "pf-docs-page-actions-link",
} as const;

export interface PageLlmActionsProps {
    readonly markdown?: string | undefined;
    readonly markdownUrl?: string | undefined;
    readonly pageUrl?: string | undefined;
    readonly siteUrl?: string | undefined;
    readonly title?: string | undefined;
    readonly providers?: readonly LlmProviderPreset[] | undefined;
    readonly showProviders?: boolean | undefined;
    readonly copyLabel?: string | undefined;
    readonly copiedLabel?: string | undefined;
}

/**
 * Page-level LLM actions bar: one-click "Copy Markdown" plus "Open in ChatGPT"
 * / "Open in Claude" deep links.
 */
export function PageLlmActions(props: PageLlmActionsProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsPageActions", PAGE_ACTIONS_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const [copied, setCopied] = createSignal(false);
    const [copying, setCopying] = createSignal(false);
    let timer: ReturnType<typeof setTimeout> | undefined;

    onCleanup(() => {
        if (timer !== undefined) clearTimeout(timer);
    });

    const resolvedMarkdownUrl = createMemo(() => {
        if (props.markdownUrl) return props.markdownUrl;
        const pageUrl = props.pageUrl ?? pathname();
        const siteUrl =
            props.siteUrl ??
            ctx.siteUrl() ??
            (typeof window !== "undefined"
                ? window.location.origin
                : undefined);
        return buildPageMarkdownUrl(pageUrl, { siteUrl });
    });

    const providerLinks = createMemo(() => {
        if (props.showProviders === false) return [];
        return buildLlmProviderLinks({
            markdownUrl: resolvedMarkdownUrl(),
            pageTitle: props.title,
            providers: props.providers,
        });
    });

    const handleCopy = async () => {
        if (copying()) return;
        setCopying(true);
        try {
            let content = props.markdown;
            if (content === undefined) {
                const res = await fetch(resolvedMarkdownUrl());
                if (!res.ok) {
                    throw new Error(`Failed to fetch markdown (${res.status})`);
                }
                content = await res.text();
            }
            if (typeof navigator !== "undefined" && navigator.clipboard) {
                await navigator.clipboard.writeText(content);
            }
            setCopied(true);
            if (timer !== undefined) clearTimeout(timer);
            timer = setTimeout(() => setCopied(false), 2000);
        } finally {
            setCopying(false);
        }
    };

    return (
        <div class={slots().root} role="group" aria-label="Page LLM actions">
            <Button
                variant="outlined"
                size="small"
                disabled={copying()}
                icon={<LucideIcon icon={copied() ? Check : Copy} size={14} />}
                label={
                    copied()
                        ? (props.copiedLabel ?? "Copied")
                        : (props.copyLabel ?? "Copy Markdown")
                }
                onClick={() => void handleCopy()}
            />
            <For each={providerLinks()} keyed={(provider) => provider.id}>
                {(provider) => (
                    <a
                        href={provider().href}
                        target="_blank"
                        rel="noopener noreferrer"
                        class={slots().link}
                    >
                        <span>{provider().label}</span>
                        <LucideIcon icon={ExternalLink} size={12} />
                    </a>
                )}
            </For>
        </div>
    );
}
