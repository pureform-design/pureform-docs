"use client";

import {
    buildLlmProviderLinks,
    buildPageMarkdownUrl,
    type LlmProviderConfig,
} from "@pureform-docs/core";
import { LucideIcon } from "@pureform/icons-lucide/react";
import { Button } from "@pureform/react/button";
import { Menu } from "@pureform/react/menu";
import { Check, ChevronDown, Copy, ExternalLink, Sparkles } from "lucide";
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

export interface PageLlmActionItem {
    readonly id: string;
    readonly label: string;
    readonly href?: string | undefined;
    readonly icon?: ReactNode | undefined;
    /** Whether to show the trailing external-link icon. Defaults to `Boolean(href)`. */
    readonly external?: boolean | undefined;
    /** Custom click handler. When omitted and `href` is set, opens `href` in a new tab. */
    readonly onSelect?: (() => void) | undefined;
}

export interface PageLlmActionsProps {
    /** Raw markdown content for the current page. When omitted, `markdownUrl` is fetched on click. */
    readonly markdown?: string | undefined;
    /** Explicit `.mdx` / markdown URL override. Defaults to `buildPageMarkdownUrl(pageUrl)`. */
    readonly markdownUrl?: string | undefined;
    /** Page pathname override (defaults to current router pathname). */
    readonly pageUrl?: string | undefined;
    /** Absolute site origin override (defaults to `window.location.origin` in the browser). */
    readonly siteUrl?: string | undefined;
    /** Optional GitHub source URL for the current page (enables `"Open in GitHub"`). */
    readonly githubUrl?: string | undefined;
    /** Optional page title passed to LLM provider prompt templates. */
    readonly title?: string | undefined;
    /** Custom prompt text sent to external AI providers. */
    readonly prompt?: string | undefined;
    /**
     * Ordered list of built-in provider IDs (`"github"`, `"markdown"`, `"scira"`,
     * `"chatgpt"`, `"claude"`, `"cursor"`) and/or custom `LlmProviderPreset` objects.
     */
    readonly providers?: readonly LlmProviderConfig[] | undefined;
    /** Additional custom items appended to the Open menu (use `providers: []` to replace defaults). */
    readonly items?: readonly PageLlmActionItem[] | undefined;
    /** Set to `false` to hide the Copy Markdown button. Defaults to `true`. */
    readonly showCopy?: boolean | undefined;
    /** Set to `false` to hide the Open dropdown menu. Defaults to `true`. */
    readonly showOpen?: boolean | undefined;
    /** Label for the copy button. Defaults to `"Copy Markdown"`. */
    readonly copyLabel?: string | undefined;
    /** Label shown after copying. Defaults to `"Copied"`. */
    readonly copiedLabel?: string | undefined;
    /** Label for the Open dropdown trigger. Defaults to `"Open"`. */
    readonly openLabel?: string | undefined;
}

function renderProviderIcon(iconId?: string): ReactNode {
    switch (iconId) {
        case "github":
            return (
                <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                >
                    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
                </svg>
            );
        case "markdown":
            return (
                <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <rect x="2" y="4" width="20" height="16" rx="2.5" />
                    <path d="M6 15V9l3 3 3-3v6" />
                    <path d="M17 9v6m0 0-2-2m2 2 2-2" />
                </svg>
            );
        case "scira":
            return (
                <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v10M7 12h10M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" />
                </svg>
            );
        case "chatgpt":
            return (
                <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                >
                    <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365 2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
                </svg>
            );
        case "claude":
            return (
                <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    aria-hidden="true"
                >
                    <path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7M8.3 3.2l7.4 17.6M15.7 3.2 8.3 20.8M3.2 8.3l17.6 7.4M3.2 15.7l17.6-7.4" />
                </svg>
            );
        case "cursor":
            return (
                <svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M12 2.5 20.5 7.25v9.5L12 21.5 3.5 16.75v-9.5L12 2.5Z" />
                    <path d="M12 2.5v9.5m0 0 8.5-4.75M12 12l-8.5-4.75M12 12v9.5" />
                </svg>
            );
        default:
            return <LucideIcon icon={Sparkles} size={15} />;
    }
}

/**
 * Page-level LLM actions bar: one-click "Copy Markdown" plus a configurable
 * "Open" dropdown menu (GitHub, Markdown, Scira AI, ChatGPT, Claude, Cursor,
 * and custom actions).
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

    const openItems = useMemo<readonly PageLlmActionItem[]>(() => {
        if (props.showOpen === false) return [];
        const fromProviders: PageLlmActionItem[] = buildLlmProviderLinks({
            markdownUrl: resolvedMarkdownUrl,
            pageTitle: props.title,
            prompt: props.prompt,
            githubUrl: props.githubUrl,
            providers: props.providers,
        }).map((provider) => ({
            id: provider.id,
            label: provider.label,
            href: provider.href,
            icon: renderProviderIcon(provider.icon),
            external: true,
        }));
        return props.items ? [...fromProviders, ...props.items] : fromProviders;
    }, [
        props.showOpen,
        resolvedMarkdownUrl,
        props.title,
        props.prompt,
        props.githubUrl,
        props.providers,
        props.items,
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

    const handleSelectOpenItem = useCallback(
        (id: string) => {
            const item = openItems.find((entry) => entry.id === id);
            if (!item) return;
            if (item.onSelect) {
                item.onSelect();
                return;
            }
            if (item.href && typeof window !== "undefined") {
                window.open(item.href, "_blank", "noopener,noreferrer");
            }
        },
        [openItems],
    );

    return (
        <div className={slots.root} role="group" aria-label="Page LLM actions">
            {props.showCopy !== false ? (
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
            ) : null}
            {openItems.length > 0 ? (
                <Menu.Root
                    positioning={{ placement: "bottom-start" }}
                    onSelect={(details) => handleSelectOpenItem(details.value)}
                >
                    <Menu.Trigger
                        as={Button}
                        type="button"
                        variant="outlined"
                        size="small"
                        label={props.openLabel ?? "Open"}
                        secondaryIcon={
                            <LucideIcon icon={ChevronDown} size={14} />
                        }
                    />
                    <Menu.Positioner>
                        <Menu.Content>
                            {openItems.map((item) => (
                                <Menu.ItemEntry
                                    key={item.id}
                                    item={{
                                        value: item.id,
                                        label: item.label,
                                        leadingIcon: item.icon,
                                        trailingIcon:
                                            (item.external ??
                                            Boolean(item.href)) ? (
                                                <LucideIcon
                                                    icon={ExternalLink}
                                                    size={13}
                                                />
                                            ) : undefined,
                                    }}
                                />
                            ))}
                        </Menu.Content>
                    </Menu.Positioner>
                </Menu.Root>
            ) : null}
        </div>
    );
}
