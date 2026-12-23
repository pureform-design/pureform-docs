import { css } from "$css";
import { CopyButton } from "@pureform/solid/copy-button";
import { Tabs } from "@pureform/solid/tabs";
import { Text } from "@pureform/solid/text";
import type { JSX } from "@solidjs/web";

export interface StackSnippet {
    readonly value: string;
    readonly label: string;
    readonly filename: string;
    readonly caption: string;
    readonly code: string;
}

const STACK_SNIPPETS: readonly StackSnippet[] = [
    {
        value: "vite",
        label: "Vite Plugin",
        filename: "vite.config.ts",
        caption:
            "Compiles MDX, builds page trees, indexes search, and emits llms.txt & sitemap automatically.",
        code: `import { pureformDocs } from "@pureform-docs/vite";
import pureform from "@pureform/bundler/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        pureform(codegen),
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            sitemap: true,
            llms: { title: "Pureform Docs" },
        }),
    ],
});`,
    },
    {
        value: "preset",
        label: "Pureform Preset",
        filename: "pureform.config.ts",
        caption:
            "Target-agnostic slot specs powered by Pureform Material tokens — zero runtime style overhead.",
        code: `import { docsComponents } from "@pureform-docs/preset";
import { materialLayout, materialTypescale } from "@pureform/material";
import { MATERIAL_SHAPES, pureform } from "@pureform/preset";

export default pureform({
    shapes: MATERIAL_SHAPES,
    layout: materialLayout(),
    typography: materialTypescale(),
    components: ({ defaults, helpers }) => ({
        ...defaults,
        ...docsComponents(helpers),
    }),
});`,
    },
    {
        value: "ui",
        label: "Solid & React",
        filename: "src/routes/docs/$.tsx",
        caption:
            "1:1 parity UI kits for Solid 2 and React 19 with keyboard-first search, TOC, and Ask AI.",
        code: `import { DocsLayout, DocsPage } from "@pureform-docs/solid";

export function DocsRoute(props: { page: LoadedDocsPage }) {
    return (
        <DocsLayout title="Pureform Docs">
            <DocsPage
                title={props.page.data.title}
                description={props.page.data.description}
                toc={props.page.toc}
                llmActions={{ markdown: props.page.raw }}
            >
                <props.page.Content />
            </DocsPage>
        </DocsLayout>
    );
}`,
    },
];

const shellStyles = css({
    width: "100%",
    maxWidth: "100%",
    minWidth: "0",
    borderRadius: { base: "large", sm: "extraLarge" },
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundColor: "surfaceContainerLow",
    boxShadow: "level2",
    overflow: "hidden",
    transitionProperty: "border-color, box-shadow",
    transitionDuration: "medium2",
    transitionTimingFunction: "standard",
    _hover: {
        borderColor: "outline",
        boxShadow: "level3",
    },
});

const chromeBarStyles = css({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    paddingBlock: "0.75rem",
    paddingInline: { base: "0.875rem", sm: "1.125rem" },
    backgroundColor: "surfaceContainer",
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: "outlineVariant",
});

const windowDotsStyles = css({
    display: "flex",
    alignItems: "center",
    gap: "0.4rem",
});

const dotStyles = css({
    width: "0.625rem",
    height: "0.625rem",
    borderRadius: "full",
    backgroundColor: "outlineVariant",
});

const tabsWrapStyles = css({
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: "outlineVariant",
    backgroundColor: "surfaceContainerLow",
});

const panelStyles = css({
    paddingBlock: "1.125rem",
    paddingInline: { base: "1rem", md: "1.5rem" },
});

const panelHeaderStyles = css({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    marginBottom: "0.875rem",
    flexWrap: "wrap",
});

const filenameBadgeStyles = css({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.4rem",
    paddingBlock: "0.2rem",
    paddingInline: "0.625rem",
    borderRadius: "small",
    backgroundColor: "surfaceContainerHigh",
    color: "onSurface",
    fontFamily: "mono",
    fontSize: "0.8125rem",
    lineHeight: "1.25rem",
});

const codePreStyles = css({
    margin: "0",
    paddingBlock: { base: "0.875rem", sm: "1rem" },
    paddingInline: { base: "0.875rem", sm: "1.125rem" },
    borderRadius: "medium",
    backgroundColor: "surfaceContainerLowest",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    color: "onSurface",
    fontFamily: "mono",
    fontSize: { base: "0.75rem", sm: "0.8125rem" },
    lineHeight: "1.55",
    maxWidth: "100%",
    overflowX: "auto",
    textAlign: "left",
});

const captionStyles = css({
    marginTop: "0.875rem",
    color: "onSurfaceVariant",
});

export function HomeCodeShowcase(): JSX.Element {
    return (
        <div class={shellStyles}>
            <div class={chromeBarStyles}>
                <div class={windowDotsStyles} aria-hidden="true">
                    <span class={dotStyles} />
                    <span class={dotStyles} />
                    <span class={dotStyles} />
                </div>
                <Text as="span" textStyle="labelMedium">
                    Pureform Docs Pipeline
                </Text>
                <Text
                    as="span"
                    textStyle="labelSmall"
                    class={css({
                        display: { base: "none", sm: "inline" },
                        color: "onSurfaceVariant",
                    })}
                >
                    TypeScript • Zero-Runtime CSS
                </Text>
            </div>
            <Tabs
                aria-label="Pureform Docs architecture stack"
                transition="fadeThrough"
                class={{
                    list: tabsWrapStyles,
                }}
                items={STACK_SNIPPETS.map((snippet) => ({
                    value: snippet.value,
                    label: snippet.label,
                    content: (
                        <div class={panelStyles}>
                            <div class={panelHeaderStyles}>
                                <span class={filenameBadgeStyles}>
                                    {snippet.filename}
                                </span>
                                <CopyButton value={snippet.code} />
                            </div>
                            <pre class={codePreStyles}>
                                <code>{snippet.code}</code>
                            </pre>
                            <Text
                                as="p"
                                textStyle="bodySmall"
                                class={captionStyles}
                            >
                                {snippet.caption}
                            </Text>
                        </div>
                    ),
                }))}
            />
        </div>
    );
}

export function BrandMark(props: { readonly size?: number } = {}): JSX.Element {
    const size = () => props.size ?? 26;
    return (
        <svg
            width={size()}
            height={size()}
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
        >
            <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                fill="var(--colors-primary)"
                d="M17 2H47A15 15 0 0 1 62 17V47A15 15 0 0 1 47 62H17A15 15 0 0 1 2 47V17A15 15 0 0 1 17 2ZM13.5 51V29.5C13.5 19.5 19 14.5 28.5 14.5H50.5C48.5 21.5 44.5 25 38.5 25H29C23.5 25 21.5 27.5 21.5 33V49.2C21.5 50.2 20.7 51 19.7 51H13.5ZM26.5 51V36.5C26.5 31 29.5 28.5 35 28.5H50.5C48.5 35.5 44.5 39 38.5 39H34.5C32.2 39 31 40.3 31 42.8V45.5C31 48.6 29.2 50.5 26.5 51Z"
            />
        </svg>
    );
}

export function SearchIcon(): JSX.Element {
    return (
        <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    );
}

export function SparkleIcon(): JSX.Element {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        </svg>
    );
}

export function LayersIcon(): JSX.Element {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
            <path d="m2 12 8.58 3.91a2 2 0 0 0 1.66 0L22 12" />
            <path d="m2 17 8.58 3.91a2 2 0 0 0 1.66 0L22 17" />
        </svg>
    );
}

export function PaletteIcon(): JSX.Element {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
            <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
            <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
            <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
            <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
        </svg>
    );
}

export function RouteIcon(): JSX.Element {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <circle cx="6" cy="19" r="3" />
            <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
            <circle cx="18" cy="5" r="3" />
        </svg>
    );
}

export function GlobeIcon(): JSX.Element {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
            <path d="M2 12h20" />
        </svg>
    );
}

export function TerminalIcon(): JSX.Element {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <polyline points="4 17 10 11 4 5" />
            <line x1="12" x2="20" y1="19" y2="19" />
        </svg>
    );
}

export function ArrowRightIcon(): JSX.Element {
    return (
        <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
        </svg>
    );
}
