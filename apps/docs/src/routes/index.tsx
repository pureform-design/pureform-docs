import { css } from "$css";
import {
    AskAiSheet,
    SearchDialog,
    ThemeToggle,
    useDocsContext,
} from "@pureform-docs/solid";
import { Button } from "@pureform/solid/button";
import { Card } from "@pureform/solid/card";
import { CopyButton } from "@pureform/solid/copy-button";
import { Separator } from "@pureform/solid/separator";
import { Text } from "@pureform/solid/text";
import type { JSX } from "@solidjs/web";
import { createFileRoute, Link } from "@tanstack/solid-router";
import { For, Show } from "solid-js";

import {
    ArrowRightIcon,
    BrandMark,
    GlobeIcon,
    HomeCodeShowcase,
    LayersIcon,
    PaletteIcon,
    RouteIcon,
    SearchIcon,
    SparkleIcon,
    TerminalIcon,
} from "../components/HomeShowcase";

const INSTALL_CMD =
    "bun add @pureform-docs/core @pureform-docs/vite @pureform-docs/solid @pureform-docs/preset";

interface FeatureItem {
    readonly title: string;
    readonly description: string;
    readonly tag: string;
    readonly splat: string;
    readonly tone: "primary" | "secondary" | "tertiary";
    readonly icon: () => JSX.Element;
}

const FEATURES: readonly FeatureItem[] = [
    {
        title: "Framework-Agnostic Core",
        description:
            "Page trees, frontmatter schemas, search indexing, i18n, and llms.txt generation live in @pureform-docs/core with zero UI framework dependencies.",
        tag: "@pureform-docs/core",
        splat: "reference/core-api",
        tone: "primary",
        icon: LayersIcon,
    },
    {
        title: "Pureform Tokens & Panda CSS",
        description:
            "@pureform-docs/preset styles both Solid 2 and React UI kits using Pureform Material tokens with zero runtime style overhead.",
        tag: "@pureform-docs/preset",
        splat: "how-to/customize-styling-and-ui",
        tone: "tertiary",
        icon: PaletteIcon,
    },
    {
        title: "Solid Start & TanStack Start",
        description:
            "First-class adapters for Solid Start (router-agnostic + TanStack & Solid Router subpaths) and TanStack Start for both React 19 and Solid 2.",
        tag: "Multi-Framework",
        splat: "reference/framework-adapters",
        tone: "secondary",
        icon: RouteIcon,
    },
    {
        title: "Instant Full-Text Search",
        description:
            "Built-in ⌘K command palette and static or server search with swappable built-in, MiniSearch, and Orama engines.",
        tag: "⌘K Command Palette",
        splat: "how-to/configure-search",
        tone: "primary",
        icon: SearchIcon,
    },
    {
        title: "AI & LLM Native",
        description:
            "Automatic llms.txt, raw Markdown endpoints, copy-for-LLM actions, and client-side Ask AI via Browser LanguageModel & WebLLM.",
        tag: "llms.txt + Ask AI",
        splat: "how-to/add-ai-and-mcp",
        tone: "tertiary",
        icon: SparkleIcon,
    },
    {
        title: "MDX, Versioning & i18n",
        description:
            "Powered by @pureform-mdx with callouts, synced code tabs, type tables, multi-locale routing, and version switchers.",
        tag: "@pureform-mdx",
        splat: "how-to/configure-i18n",
        tone: "secondary",
        icon: GlobeIcon,
    },
];

interface GuideCardItem {
    readonly eyebrow: string;
    readonly title: string;
    readonly description: string;
    readonly splat: string;
}

const GUIDE_CARDS: readonly GuideCardItem[] = [
    {
        eyebrow: "Tutorial",
        title: "Build your first docs site",
        description:
            "Go from an empty Vite project to a working Solid 2 documentation site with search and dark mode.",
        splat: "tutorials/getting-started",
    },
    {
        eyebrow: "How-to",
        title: "Organize pages & navigation",
        description:
            "Configure frontmatter, meta.json ordering, separators, external links, and root sidebar tabs.",
        splat: "how-to/organize-pages-and-navigation",
    },
    {
        eyebrow: "Reference",
        title: "Core API & Configuration",
        description:
            "Inspect pureformDocs() options, virtual modules, UI components, and framework adapters.",
        splat: "reference/core-api",
    },
    {
        eyebrow: "Explanation",
        title: "Architecture & trade-offs",
        description:
            "Understand package layering, Pureform token compilation, and cross-framework parity.",
        splat: "explanation/architecture",
    },
];

const pageStyles = css({
    position: "relative",
    minHeight: "100dvh",
    overflowX: "clip",
    backgroundColor: "surface",
    color: "onSurface",
});

const navHeaderStyles = css({
    position: "sticky",
    top: "0",
    zIndex: "raised",
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: "outlineVariant",
    backgroundColor: "surface",
    backdropFilter: "blur(12px)",
});

const navInnerStyles = css({
    maxWidth: "72rem",
    marginInline: "auto",
    paddingBlock: "0.75rem",
    paddingInline: { base: "1rem", md: "1.5rem" },
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "1rem",
});

const brandLinkStyles = css({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.625rem",
    color: "primary",
    textDecoration: "none",
    fontWeight: "600",
    whiteSpace: "nowrap",
    flexShrink: "0",
    transitionProperty: "opacity",
    transitionDuration: "short4",
    _hover: {
        opacity: "0.85",
    },
});

const navLinksStyles = css({
    display: { base: "none", md: "flex" },
    alignItems: "center",
    gap: "1.25rem",
});

const navLinkStyles = css({
    color: "onSurfaceVariant",
    textDecoration: "none",
    fontSize: "0.875rem",
    fontWeight: "500",
    transitionProperty: "color",
    transitionDuration: "short4",
    _hover: {
        color: "primary",
    },
});

const navControlsStyles = css({
    display: "flex",
    alignItems: "center",
    gap: { base: "0.375rem", sm: "0.5rem" },
    flexShrink: "0",
});

const ctaActionsStyles = css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "0.75rem",
});

const searchTriggerStyles = css({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    paddingBlock: "0.45rem",
    paddingInline: { base: "0.55rem", sm: "0.75rem" },
    minHeight: "2.25rem",
    borderRadius: "full",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundColor: "surfaceContainerLow",
    color: "onSurfaceVariant",
    fontSize: "0.8125rem",
    cursor: "pointer",
    transitionProperty: "border-color, background-color, color",
    transitionDuration: "short4",
    transitionTimingFunction: "standard",
    _hover: {
        borderColor: "primary",
        backgroundColor: "surfaceContainer",
        color: "onSurface",
    },
});

const searchLabelStyles = css({
    display: { base: "none", sm: "inline" },
});

const kbdStyles = css({
    display: { base: "none", sm: "inline-flex" },
    alignItems: "center",
    paddingBlock: "0.1rem",
    paddingInline: "0.4rem",
    borderRadius: "extraSmall",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundColor: "surfaceContainerHighest",
    color: "onSurfaceVariant",
    fontFamily: "mono",
    fontSize: "0.6875rem",
    lineHeight: "1.1",
});

const heroSectionStyles = css({
    position: "relative",
    paddingTop: { base: "3.5rem", md: "5.5rem" },
    paddingBottom: { base: "3rem", md: "4.5rem" },
    paddingInline: { base: "1rem", md: "1.5rem" },
    overflow: "hidden",
});

const heroBackdropStyles = css({
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    overflow: "hidden",
    zIndex: "0",
});

const gridPatternStyles = css({
    position: "absolute",
    inset: "0",
    backgroundImage:
        "radial-gradient({colors.outlineVariant} 1px, transparent 1px)",
    backgroundSize: "28px 28px",
    opacity: "0.45",
    maskImage:
        "radial-gradient(ellipse 75% 70% at 50% 30%, black 35%, transparent 100%)",
});

const orbPrimaryStyles = css({
    position: "absolute",
    top: "-8rem",
    left: "50%",
    marginLeft: "-26rem",
    width: "34rem",
    height: "34rem",
    borderRadius: "full",
    backgroundImage:
        "radial-gradient(circle, {colors.primaryContainer} 0%, transparent 70%)",
    opacity: "0.6",
    filter: "blur(48px)",
    animationName: "pfFloatSlow",
    animationDuration: "14s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
    _motionReduce: {
        animation: "none",
    },
});

const orbTertiaryStyles = css({
    position: "absolute",
    top: "-2rem",
    right: "50%",
    marginRight: "-28rem",
    width: "28rem",
    height: "28rem",
    borderRadius: "full",
    backgroundImage:
        "radial-gradient(circle, {colors.tertiaryContainer} 0%, transparent 70%)",
    opacity: "0.5",
    filter: "blur(52px)",
    animationName: "pfFloatAlt",
    animationDuration: "17s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
    _motionReduce: {
        animation: "none",
    },
});

const heroContainerStyles = css({
    position: "relative",
    zIndex: "1",
    maxWidth: "56rem",
    marginInline: "auto",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
});

const fadeUpBase = {
    animationName: "pfFadeUp",
    animationDuration: "long2",
    animationTimingFunction: "emphasizedDecelerate",
    animationFillMode: "both",
    _motionReduce: {
        animation: "none",
    },
} as const;

const heroBadgeStyles = css({
    ...fadeUpBase,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
    maxWidth: "100%",
    paddingBlock: "0.35rem",
    paddingInline: "0.875rem",
    borderRadius: { base: "large", sm: "full" },
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundColor: "surfaceContainerLow",
    color: "onSurfaceVariant",
    boxShadow: "level1",
    marginBottom: "1.5rem",
    textAlign: "center",
});

const liveDotStyles = css({
    width: "0.5rem",
    height: "0.5rem",
    flexShrink: "0",
    borderRadius: "full",
    backgroundColor: "primary",
    animationName: "pfPulseDot",
    animationDuration: "2.4s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
    _motionReduce: {
        animation: "none",
    },
});

const heroTitleStyles = css({
    ...fadeUpBase,
    animationDelay: "80ms",
    maxWidth: "46rem",
    letterSpacing: "-0.025em",
    lineHeight: "1.08",
    fontSize: { base: "2rem", sm: "3rem", md: "3.75rem" },
    fontWeight: "700",
    margin: "0",
});

const heroAccentStyles = css({
    backgroundImage:
        "linear-gradient(120deg, {colors.primary}, {colors.tertiary}, {colors.primary})",
    backgroundSize: "200% auto",
    backgroundClip: "text",
    color: "transparent",
    animationName: "pfShimmer",
    animationDuration: "8s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
    _motionReduce: {
        animation: "none",
    },
});

const heroSubtitleStyles = css({
    ...fadeUpBase,
    animationDelay: "160ms",
    maxWidth: "40rem",
    marginTop: "1.25rem",
    color: "onSurfaceVariant",
    lineHeight: "1.65",
});

const heroActionsStyles = css({
    ...fadeUpBase,
    animationDelay: "240ms",
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: "0.75rem",
    marginTop: "2rem",
});

const linkNoUnderlineStyles = css({
    textDecoration: "none",
});

const installBarStyles = css({
    ...fadeUpBase,
    animationDelay: "320ms",
    marginTop: "1.75rem",
    width: { base: "100%", sm: "auto" },
    maxWidth: "100%",
    minWidth: "0",
    display: "inline-flex",
    alignItems: "center",
    gap: { base: "0.5rem", sm: "0.75rem" },
    paddingBlock: { base: "0.5rem", sm: "0.35rem" },
    paddingInlineStart: { base: "0.875rem", sm: "1rem" },
    paddingInlineEnd: "0.35rem",
    borderRadius: { base: "large", md: "full" },
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundColor: "surfaceContainerLow",
    boxShadow: "level1",
});

const installIconStyles = css({
    display: "inline-flex",
    flexShrink: "0",
    color: "onSurfaceVariant",
});

const installCodeStyles = css({
    flex: "1",
    minWidth: "0",
    fontFamily: "mono",
    fontSize: { base: "0.75rem", sm: "0.8125rem" },
    lineHeight: "1.45",
    color: "onSurface",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    textAlign: "left",
});

const chipStripStyles = css({
    ...fadeUpBase,
    animationDelay: "380ms",
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: "0.5rem",
    marginTop: "1.5rem",
});

const staticBadgeStyles = css({
    display: "inline-flex",
    alignItems: "center",
    paddingBlock: "0.3rem",
    paddingInline: "0.8rem",
    borderRadius: "small",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundColor: "surfaceContainerLow",
    color: "onSurfaceVariant",
    fontSize: "0.8125rem",
    fontWeight: "500",
    lineHeight: "1.25rem",
    userSelect: "none",
    pointerEvents: "none",
});

const sectionStyles = css({
    maxWidth: "72rem",
    marginInline: "auto",
    paddingBlock: { base: "2.5rem", md: "4rem" },
    paddingInline: { base: "1rem", md: "1.5rem" },
});

const showcaseWrapStyles = css({
    ...fadeUpBase,
    animationDelay: "420ms",
    maxWidth: "56rem",
    marginInline: "auto",
});

const sectionHeaderStyles = css({
    maxWidth: "42rem",
    marginBottom: "2rem",
});

const sectionEyebrowStyles = css({
    color: "primary",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    marginBottom: "0.5rem",
});

const sectionSubtitleStyles = css({
    marginTop: "0.625rem",
    color: "onSurfaceVariant",
});

const featuresGridStyles = css({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 19rem), 1fr))",
    gap: "1.25rem",
});

const featureCardStyles = css({
    ...fadeUpBase,
    height: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "0.875rem",
    padding: "1.375rem",
    transitionProperty: "transform, border-color, box-shadow",
    transitionDuration: "medium2",
    transitionTimingFunction: "emphasizedDecelerate",
    _hover: {
        transform: "translateY(-4px)",
        borderColor: "primary",
        boxShadow: "level2",
    },
    _motionReduce: {
        animation: "none",
        _hover: {
            transform: "none",
        },
    },
});

const iconBadgePrimaryStyles = css({
    width: "2.5rem",
    height: "2.5rem",
    borderRadius: "medium",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "primaryContainer",
    color: "onPrimaryContainer",
    flexShrink: "0",
});

const iconBadgeSecondaryStyles = css({
    width: "2.5rem",
    height: "2.5rem",
    borderRadius: "medium",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "secondaryContainer",
    color: "onSecondaryContainer",
    flexShrink: "0",
});

const iconBadgeTertiaryStyles = css({
    width: "2.5rem",
    height: "2.5rem",
    borderRadius: "medium",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "tertiaryContainer",
    color: "onTertiaryContainer",
    flexShrink: "0",
});

const featureCardTopStyles = css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
});

const tagPillStyles = css({
    fontFamily: "mono",
    fontSize: "0.75rem",
    paddingBlock: "0.18rem",
    paddingInline: "0.55rem",
    borderRadius: "full",
    backgroundColor: "surfaceContainerHigh",
    color: "onSurfaceVariant",
});

const guidesGridStyles = css({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 15.5rem), 1fr))",
    gap: "1rem",
});

const guideLinkCardStyles = css({
    display: "block",
    textDecoration: "none",
    color: "inherit",
    height: "100%",
});

const guideCardInnerStyles = css({
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "1rem",
    padding: "1.25rem",
    transitionProperty: "transform, box-shadow, background-color",
    transitionDuration: "medium2",
    transitionTimingFunction: "emphasizedDecelerate",
    _hover: {
        transform: "translateY(-3px)",
        boxShadow: "level2",
    },
    _motionReduce: {
        _hover: {
            transform: "none",
        },
    },
});

const guideFooterStyles = css({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.35rem",
    color: "primary",
    fontSize: "0.875rem",
    fontWeight: "500",
});

const ctaBannerStyles = css({
    padding: { base: "2rem 1.5rem", md: "3rem 2.5rem" },
    borderRadius: "extraLarge",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    backgroundImage:
        "linear-gradient(135deg, {colors.surfaceContainerLow} 0%, {colors.primaryContainer} 140%)",
    display: "flex",
    flexDirection: { base: "column", md: "row" },
    alignItems: { base: "flex-start", md: "center" },
    justifyContent: "space-between",
    gap: "1.5rem",
});

const footerStyles = css({
    maxWidth: "72rem",
    marginInline: "auto",
    paddingBlock: "2rem",
    paddingInline: { base: "1rem", md: "1.5rem" },
    display: "flex",
    flexDirection: { base: "column", sm: "row" },
    flexWrap: "wrap",
    alignItems: { base: "flex-start", sm: "center" },
    justifyContent: "space-between",
    gap: "1rem",
    color: "onSurfaceVariant",
});

const footerLinksStyles = css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "1.25rem",
});

export const Route = createFileRoute("/")({
    head: () => ({
        meta: [
            { title: "Pureform Docs — Framework-Agnostic MDX Documentation" },
            {
                name: "description",
                content:
                    "Build fast documentation sites with @pureform, @pureform-mdx, Solid 2, and TanStack Start.",
            },
        ],
    }),
    component: HomePage,
});

function HomePage() {
    const ctx = useDocsContext();

    const badgeClassForTone = (tone: FeatureItem["tone"]) => {
        if (tone === "secondary") return iconBadgeSecondaryStyles;
        if (tone === "tertiary") return iconBadgeTertiaryStyles;
        return iconBadgePrimaryStyles;
    };

    return (
        <div class={pageStyles}>
            <header class={navHeaderStyles}>
                <div class={navInnerStyles}>
                    <Link to="/" class={brandLinkStyles}>
                        <BrandMark />
                        <Text as="span" textStyle="titleMedium">
                            Pureform Docs
                        </Text>
                    </Link>

                    <nav class={navLinksStyles} aria-label="Primary">
                        <Link
                            to="/docs/$"
                            params={{ _splat: "" }}
                            class={navLinkStyles}
                        >
                            Docs
                        </Link>
                        <Link
                            to="/docs/$"
                            params={{ _splat: "tutorials/getting-started" }}
                            class={navLinkStyles}
                        >
                            Tutorial
                        </Link>
                        <Link
                            to="/docs/$"
                            params={{ _splat: "reference/core-api" }}
                            class={navLinkStyles}
                        >
                            Reference
                        </Link>
                        <a href="/llms.txt" class={navLinkStyles}>
                            llms.txt
                        </a>
                    </nav>

                    <div class={navControlsStyles}>
                        <button
                            type="button"
                            class={searchTriggerStyles}
                            onClick={() => ctx.setSearchOpen(true)}
                            aria-label="Search documentation"
                        >
                            <SearchIcon />
                            <span class={searchLabelStyles}>Search…</span>
                            <kbd class={kbdStyles}>⌘K</kbd>
                        </button>
                        <Show when={ctx.aiClient()}>
                            <Button
                                variant="tonal"
                                size="small"
                                label="Ask AI"
                                onClick={() => ctx.setAiOpen(true)}
                            />
                        </Show>
                        <ThemeToggle />
                    </div>
                </div>
            </header>

            <main>
                <section class={heroSectionStyles}>
                    <div class={heroBackdropStyles} aria-hidden="true">
                        <div class={gridPatternStyles} />
                        <div class={orbPrimaryStyles} />
                        <div class={orbTertiaryStyles} />
                    </div>

                    <div class={heroContainerStyles}>
                        <div class={heroBadgeStyles}>
                            <span class={liveDotStyles} aria-hidden="true" />
                            <Text as="span" textStyle="labelMedium">
                                Built on @pureform &amp; @pureform-mdx •
                                Zero-Runtime Panda CSS
                            </Text>
                        </div>

                        <Text as="h1" class={heroTitleStyles}>
                            Documentation built on{" "}
                            <span class={heroAccentStyles}>
                                Pureform design tokens
                            </span>
                        </Text>

                        <Text
                            as="p"
                            textStyle="bodyLarge"
                            class={heroSubtitleStyles}
                        >
                            A modular, framework-agnostic MDX documentation
                            framework targeting Solid 2 (standalone &amp; Start
                            mode) and TanStack Start for React 19 and Solid 2.
                        </Text>

                        <div class={heroActionsStyles}>
                            <Link
                                to="/docs/$"
                                params={{ _splat: "" }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button
                                    variant="filled"
                                    label="Read the Docs"
                                />
                            </Link>
                            <Link
                                to="/docs/$"
                                params={{ _splat: "tutorials/getting-started" }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button
                                    variant="tonal"
                                    label="Getting Started"
                                />
                            </Link>
                            <a href="/llms.txt" class={linkNoUnderlineStyles}>
                                <Button variant="outlined" label="llms.txt" />
                            </a>
                        </div>

                        <div class={installBarStyles}>
                            <span class={installIconStyles}>
                                <TerminalIcon />
                            </span>
                            <code class={installCodeStyles}>{INSTALL_CMD}</code>
                            <CopyButton value={INSTALL_CMD} />
                        </div>

                        <div class={chipStripStyles}>
                            <span class={staticBadgeStyles}>
                                Solid 2 + Start
                            </span>
                            <span class={staticBadgeStyles}>React 19</span>
                            <span class={staticBadgeStyles}>
                                TanStack Start
                            </span>
                            <span class={staticBadgeStyles}>Panda CSS</span>
                            <span class={staticBadgeStyles}>
                                llms.txt &amp; Ask AI
                            </span>
                        </div>
                    </div>
                </section>

                <section
                    class={sectionStyles}
                    aria-label="Interactive stack preview"
                >
                    <div class={showcaseWrapStyles}>
                        <HomeCodeShowcase />
                    </div>
                </section>

                <section
                    class={sectionStyles}
                    aria-labelledby="features-heading"
                >
                    <div class={sectionHeaderStyles}>
                        <Text
                            as="p"
                            textStyle="labelLarge"
                            class={sectionEyebrowStyles}
                        >
                            Pureform Infrastructure
                        </Text>
                        <Text
                            as="h2"
                            id="features-heading"
                            textStyle="headlineMedium"
                        >
                            Everything a modern docs site needs, composed
                            cleanly
                        </Text>
                        <Text
                            as="p"
                            textStyle="bodyLarge"
                            class={sectionSubtitleStyles}
                        >
                            One framework-agnostic core, one target-agnostic
                            Pureform preset, and thin 1:1 framework bindings.
                        </Text>
                    </div>

                    <div class={featuresGridStyles}>
                        <For each={FEATURES}>
                            {(feature, index) => (
                                <Link
                                    to="/docs/$"
                                    params={{ _splat: feature.splat }}
                                    class={guideLinkCardStyles}
                                >
                                    <Card
                                        variant="outlined"
                                        class={{ root: featureCardStyles }}
                                        style={{
                                            root: {
                                                "animation-delay": `${index() * 70}ms`,
                                            },
                                        }}
                                    >
                                        <div class={featureCardTopStyles}>
                                            <span
                                                class={badgeClassForTone(
                                                    feature.tone,
                                                )}
                                            >
                                                {feature.icon()}
                                            </span>
                                            <span class={tagPillStyles}>
                                                {feature.tag}
                                            </span>
                                        </div>
                                        <Text as="h3" textStyle="titleMedium">
                                            {feature.title}
                                        </Text>
                                        <Text
                                            as="p"
                                            textStyle="bodyMedium"
                                            class={css({
                                                color: "onSurfaceVariant",
                                            })}
                                        >
                                            {feature.description}
                                        </Text>
                                        <span
                                            class={css({
                                                marginTop: "auto",
                                                paddingTop: "0.35rem",
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "0.35rem",
                                                color: "primary",
                                                fontSize: "0.875rem",
                                                fontWeight: "500",
                                            })}
                                        >
                                            <span>Read docs</span>
                                            <ArrowRightIcon />
                                        </span>
                                    </Card>
                                </Link>
                            )}
                        </For>
                    </div>
                </section>

                <section class={sectionStyles} aria-labelledby="guides-heading">
                    <div class={sectionHeaderStyles}>
                        <Text
                            as="p"
                            textStyle="labelLarge"
                            class={sectionEyebrowStyles}
                        >
                            Start Exploring
                        </Text>
                        <Text
                            as="h2"
                            id="guides-heading"
                            textStyle="headlineMedium"
                        >
                            Jump straight to what you need
                        </Text>
                    </div>

                    <div class={guidesGridStyles}>
                        <For each={GUIDE_CARDS}>
                            {(guide) => (
                                <Link
                                    to="/docs/$"
                                    params={{ _splat: guide.splat }}
                                    class={guideLinkCardStyles}
                                >
                                    <Card
                                        variant="filled"
                                        class={{ root: guideCardInnerStyles }}
                                    >
                                        <div>
                                            <Text
                                                as="p"
                                                textStyle="labelMedium"
                                                class={css({
                                                    color: "primary",
                                                    marginBottom: "0.35rem",
                                                })}
                                            >
                                                {guide.eyebrow}
                                            </Text>
                                            <Text
                                                as="h3"
                                                textStyle="titleMedium"
                                            >
                                                {guide.title}
                                            </Text>
                                            <Text
                                                as="p"
                                                textStyle="bodySmall"
                                                class={css({
                                                    marginTop: "0.5rem",
                                                    color: "onSurfaceVariant",
                                                })}
                                            >
                                                {guide.description}
                                            </Text>
                                        </div>
                                        <span class={guideFooterStyles}>
                                            <span>Explore</span>
                                            <ArrowRightIcon />
                                        </span>
                                    </Card>
                                </Link>
                            )}
                        </For>
                    </div>
                </section>

                <section class={sectionStyles}>
                    <div class={ctaBannerStyles}>
                        <div>
                            <Text as="h2" textStyle="headlineSmall">
                                Ready to ship your documentation?
                            </Text>
                            <Text
                                as="p"
                                textStyle="bodyMedium"
                                class={css({
                                    marginTop: "0.4rem",
                                    color: "onSurfaceVariant",
                                })}
                            >
                                Follow the getting-started tutorial or inspect
                                the live docs right here.
                            </Text>
                        </div>
                        <div class={ctaActionsStyles}>
                            <Link
                                to="/docs/$"
                                params={{ _splat: "tutorials/getting-started" }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button
                                    variant="filled"
                                    label="Start the Tutorial"
                                />
                            </Link>
                            <Link
                                to="/docs/$"
                                params={{ _splat: "" }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button
                                    variant="outlined"
                                    label="Browse Docs"
                                />
                            </Link>
                        </div>
                    </div>
                </section>
            </main>

            <Separator />

            <footer class={footerStyles}>
                <div class={brandLinkStyles}>
                    <BrandMark />
                    <Text as="span" textStyle="labelLarge">
                        Pureform Docs
                    </Text>
                </div>
                <div class={footerLinksStyles}>
                    <Link
                        to="/docs/$"
                        params={{ _splat: "" }}
                        class={navLinkStyles}
                    >
                        Documentation
                    </Link>
                    <a href="/llms.txt" class={navLinkStyles}>
                        llms.txt
                    </a>
                    <a href="/rss.xml" class={navLinkStyles}>
                        RSS
                    </a>
                    <a
                        href="https://github.com/pureform-design/pureform-docs"
                        target="_blank"
                        rel="noopener noreferrer"
                        class={navLinkStyles}
                    >
                        GitHub
                    </a>
                </div>
            </footer>

            <SearchDialog />
            <AskAiSheet />
        </div>
    );
}
