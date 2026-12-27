import { css } from "$css";
import { AskAiSheet, SearchDialog } from "@pureform-docs/solid-web";
import { LucideIcon } from "@pureform/icons-lucide/solid";
import { Button } from "@pureform/solid-web/button";
import { Card } from "@pureform/solid-web/card";
import { Separator } from "@pureform/solid-web/separator";
import { Text } from "@pureform/solid-web/text";
import { createFileRoute, Link } from "@tanstack/solid-router";
import {
    ArrowRight,
    FileCode2,
    Globe,
    type IconNode,
    Layers,
    Palette,
    Route as RouteIcon,
    Search,
} from "lucide";
import { For } from "solid-js";

import { BrandMark } from "../components/HomeShowcase";
import { SiteAppBar } from "../components/SiteAppBar";

interface FeatureItem {
    readonly title: string;
    readonly description: string;
    readonly packageName: string;
    readonly splat: string;
    readonly icon: IconNode;
}

const FEATURES: readonly FeatureItem[] = [
    {
        title: "Framework-agnostic core",
        description:
            "Page trees, frontmatter schemas, search indexing, i18n, and llms.txt generation run in @pureform-docs/core with zero UI framework dependencies.",
        packageName: "@pureform-docs/core",
        splat: "reference/core-api",
        icon: Layers,
    },
    {
        title: "Pureform tokens and Panda CSS",
        description:
            "One Pureform preset compiles static CSS tokens for both Solid 2 and React 19 UI kits with zero runtime style overhead.",
        packageName: "@pureform-docs/preset",
        splat: "how-to/customize-styling-and-ui",
        icon: Palette,
    },
    {
        title: "Solid Start and TanStack Start",
        description:
            "Thin 1:1 framework adapters connect virtual modules and static prerendering to Solid Start and TanStack Start.",
        packageName: "@pureform-docs/solid · react",
        splat: "reference/framework-adapters",
        icon: RouteIcon,
    },
    {
        title: "Full-text search",
        description:
            "Built-in ⌘K command palette with static or server search across swappable built-in, MiniSearch, and Orama engines.",
        packageName: "⌘K · MiniSearch · Orama",
        splat: "how-to/configure-search",
        icon: Search,
    },
    {
        title: "Verified Markdown for LLMs",
        description:
            "Emits /llms.txt, /llms-full.txt, and per-page .md files with Tree-sitter AST validation for commit-pinned CodeCite links.",
        packageName: "llms.txt · CodeCite AST",
        splat: "how-to/add-ai-and-mcp",
        icon: FileCode2,
    },
    {
        title: "MDX, versioning, and i18n",
        description:
            "Powered by @pureform-mdx with callouts, synced code tabs, type tables, multi-locale routing, and version switchers.",
        packageName: "@pureform-mdx",
        splat: "how-to/configure-i18n",
        icon: Globe,
    },
];

interface GuideCardItem {
    readonly index: string;
    readonly kind: string;
    readonly title: string;
    readonly description: string;
    readonly splat: string;
}

const GUIDE_CARDS: readonly GuideCardItem[] = [
    {
        index: "01",
        kind: "Tutorial",
        title: "Build your first docs site",
        description:
            "Go from an empty Vite project to a Solid 2 docs site with search, dark mode, and static prerendering.",
        splat: "tutorials/getting-started",
    },
    {
        index: "02",
        kind: "How-to",
        title: "Organize pages and navigation",
        description:
            "Configure frontmatter, meta.json ordering, separators, external links, and root sidebar tabs.",
        splat: "how-to/organize-pages-and-navigation",
    },
    {
        index: "03",
        kind: "Reference",
        title: "Core API and configuration",
        description:
            "Inspect pureformDocs() options, virtual modules, UI components, and framework adapters.",
        splat: "reference/core-api",
    },
    {
        index: "04",
        kind: "Explanation",
        title: "Architecture and trade-offs",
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

const brandLinkStyles = css({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "onSurface",
    textDecoration: "none",
    fontWeight: "500",
    whiteSpace: "nowrap",
    flexShrink: "0",
});

const navLinkStyles = css({
    color: "onSurfaceVariant",
    textDecoration: "none",
    fontSize: "0.875rem",
    lineHeight: "1.25rem",
    fontWeight: "500",
    transitionProperty: "color",
    transitionDuration: "160ms",
    _hover: {
        color: "onSurface",
    },
});

const linkNoUnderlineStyles = css({
    textDecoration: "none",
});

const heroEnterStyles = css({
    animationName: "pfFadeUp",
    animationDuration: "360ms",
    animationTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    animationFillMode: "both",
    _motionReduce: {
        animation: "none",
    },
});

const heroSectionStyles = css({
    position: "relative",
    overflow: "hidden",
    paddingTop: { base: "3rem", md: "6rem" },
    paddingBottom: { base: "3rem", md: "5rem" },
    paddingInline: { base: "1rem", md: "1.5rem" },
});

const heroBackdropStyles = css({
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    overflow: "hidden",
    zIndex: "0",
});

const heroAmbientWashStyles = css({
    position: "absolute",
    inset: "0",
    backgroundImage:
        "radial-gradient(ellipse 70% 55% at 50% 0%, {colors.primaryContainer} 0%, transparent 70%)",
    opacity: "0.28",
});

const heroPointerGlowStyles = css({
    position: "absolute",
    inset: "0",
    backgroundImage:
        "radial-gradient(28rem circle at var(--hero-x, 50%) var(--hero-y, 25%), {colors.primaryContainer} 0%, transparent 70%)",
    opacity: "0.22",
    transitionProperty: "opacity",
    transitionDuration: "300ms",
    _motionReduce: {
        display: "none",
    },
});

const heroGridLinesStyles = css({
    position: "absolute",
    inset: "0",
    backgroundImage:
        "linear-gradient(to right, {colors.outlineVariant} 1px, transparent 1px), linear-gradient(to bottom, {colors.outlineVariant} 1px, transparent 1px)",
    backgroundSize: "64px 64px",
    backgroundPosition: "center top",
    opacity: "0.35",
    maskImage:
        "radial-gradient(ellipse 80% 75% at 50% 35%, black 25%, transparent 100%)",
});

const heroBeamTopStyles = css({
    position: "absolute",
    top: "64px",
    left: "0",
    width: "14rem",
    height: "1px",
    opacity: "0",
    backgroundImage:
        "linear-gradient(90deg, transparent 0%, {colors.primary} 50%, transparent 100%)",
    animationName: "pfBeamX",
    animationDuration: "9s",
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
    animationFillMode: "both",
    _motionReduce: {
        display: "none",
    },
});

const heroBeamBottomStyles = css({
    position: "absolute",
    top: "256px",
    left: "0",
    width: "10rem",
    height: "1px",
    opacity: "0",
    backgroundImage:
        "linear-gradient(90deg, transparent 0%, {colors.primary} 50%, transparent 100%)",
    animationName: "pfBeamX",
    animationDuration: "13s",
    animationDelay: "-5s",
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
    animationFillMode: "both",
    _motionReduce: {
        display: "none",
    },
});

const heroCopyStyles = css({
    position: "relative",
    zIndex: "1",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: { base: "1.25rem", md: "1.5rem" },
    maxWidth: "46rem",
    marginInline: "auto",
    minWidth: "0",
});

const heroTitleStyles = css({
    margin: "0",
    maxWidth: "40rem",
    fontSize: { base: "2rem", sm: "2.75rem", md: "3.5rem" },
    lineHeight: "1.08",
    letterSpacing: "-0.025em",
    fontWeight: "500",
    color: "onSurface",
});

const heroSubtitleStyles = css({
    margin: "0",
    maxWidth: "38rem",
    color: "onSurfaceVariant",
    lineHeight: "1.6",
});

const heroActionsStyles = css({
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: "0.75rem",
    width: { base: "100%", sm: "auto" },
});

const sectionStyles = css({
    maxWidth: "72rem",
    marginInline: "auto",
    paddingBlock: { base: "2.5rem", md: "4rem" },
    paddingInline: { base: "1rem", md: "1.5rem" },
});

const sectionHeaderStyles = css({
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    maxWidth: "38rem",
    marginBottom: { base: "1.5rem", md: "2rem" },
});

const sectionLabelStyles = css({
    fontFamily: "mono",
    fontSize: "0.75rem",
    lineHeight: "1rem",
    color: "onSurfaceVariant",
    margin: "0",
});

const sectionTitleStyles = css({
    margin: "0",
    fontWeight: "500",
    color: "onSurface",
});

const sectionSubtitleStyles = css({
    margin: "0",
    color: "onSurfaceVariant",
});

const featuresGridStyles = css({
    display: "grid",
    gridTemplateColumns: {
        base: "minmax(0, 1fr)",
        md: "repeat(2, minmax(0, 1fr))",
    },
    gap: "1rem",
});

const cardLinkStyles = css({
    display: "block",
    textDecoration: "none",
    color: "inherit",
    height: "100%",
    minWidth: "0",
});

const featureCardStyles = css({
    height: "100%",
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    gap: "0.75rem",
    padding: { base: "1.25rem", sm: "1.5rem" },
    borderRadius: "medium",
    backgroundColor: "surface",
    borderColor: "outlineVariant",
    transitionProperty: "border-color, background-color",
    transitionDuration: "160ms",
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    _hover: {
        borderColor: "outline",
        backgroundColor: "surfaceContainerLow",
    },
});

const featureCardMetaStyles = css({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    minWidth: "0",
    color: "onSurfaceVariant",
});

const featureCardTitleRowStyles = css({
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    minWidth: "0",
    color: "onSurfaceVariant",
});

const monoMetaStyles = css({
    fontFamily: "mono",
    fontSize: "0.75rem",
    lineHeight: "1rem",
    color: "onSurfaceVariant",
    fontVariantNumeric: "tabular-nums",
    overflowWrap: "anywhere",
});

const cardActionRowStyles = css({
    marginTop: "auto",
    paddingTop: "0.5rem",
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "primary",
    fontSize: "0.875rem",
    lineHeight: "1.25rem",
    fontWeight: "500",
});

const guidesGridStyles = css({
    display: "grid",
    gridTemplateColumns: {
        base: "minmax(0, 1fr)",
        sm: "repeat(2, minmax(0, 1fr))",
        lg: "repeat(4, minmax(0, 1fr))",
    },
    gap: "1rem",
});

const guideCardStyles = css({
    height: "100%",
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "1rem",
    padding: { base: "1.25rem", sm: "1.5rem" },
    borderRadius: "medium",
    backgroundColor: "surfaceContainerLow",
    borderColor: "outlineVariant",
    transitionProperty: "border-color, background-color",
    transitionDuration: "160ms",
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    _hover: {
        borderColor: "outline",
        backgroundColor: "surfaceContainer",
    },
});

const guideCardHeaderStyles = css({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
    marginBottom: "0.75rem",
});

const ctaPanelStyles = css({
    padding: { base: "1.25rem", md: "2.5rem" },
    borderRadius: "large",
    backgroundColor: "surfaceContainerLow",
    borderColor: "outlineVariant",
    display: "flex",
    flexDirection: { base: "column", md: "row" },
    alignItems: { base: "flex-start", md: "center" },
    justifyContent: "space-between",
    gap: "1.5rem",
});

const ctaActionsStyles = css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "0.75rem",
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
    gap: "1.5rem",
});

export const Route = createFileRoute("/")({
    head: () => ({
        meta: [
            { title: "Pureform Docs — Framework-agnostic MDX documentation" },
            {
                name: "description",
                content:
                    "Build documentation sites with @pureform, @pureform-mdx, Solid 2, and TanStack Start.",
            },
        ],
    }),
    component: HomePage,
});

function HomePage() {
    const handleHeroPointerMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const el = e.currentTarget as HTMLElement;
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--hero-x", `${e.clientX - rect.left}px`);
        el.style.setProperty("--hero-y", `${e.clientY - rect.top}px`);
    };

    return (
        <div class={pageStyles}>
            <SiteAppBar showNav />

            <main>
                <section
                    class={heroSectionStyles}
                    onPointerMove={handleHeroPointerMove}
                >
                    <div class={heroBackdropStyles} aria-hidden="true">
                        <div class={heroAmbientWashStyles} />
                        <div class={heroPointerGlowStyles} />
                        <div class={heroGridLinesStyles} />
                        <div class={heroBeamTopStyles} />
                        <div class={heroBeamBottomStyles} />
                    </div>

                    <div class={`${heroCopyStyles} ${heroEnterStyles}`}>
                        <Text as="h1" class={heroTitleStyles}>
                            MDX documentation built on Pureform tokens
                        </Text>

                        <Text
                            as="p"
                            textStyle="bodyLarge"
                            class={heroSubtitleStyles}
                        >
                            Framework-agnostic docs core for Solid 2 and React
                            19, compiling MDX into web pages, search indexes,
                            and commit-pinned Markdown for LLMs
                        </Text>

                        <div class={heroActionsStyles}>
                            <Link
                                to="/docs/$"
                                params={{ _splat: "" }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button variant="filled" label="Read docs" />
                            </Link>
                            <Link
                                to="/docs/$"
                                params={{
                                    _splat: "tutorials/getting-started",
                                }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button
                                    variant="outlined"
                                    label="Getting started"
                                />
                            </Link>
                        </div>
                    </div>
                </section>

                <Separator />

                <section
                    class={sectionStyles}
                    aria-labelledby="features-heading"
                >
                    <div class={sectionHeaderStyles}>
                        <p class={sectionLabelStyles}>Architecture</p>
                        <Text
                            as="h2"
                            id="features-heading"
                            textStyle="headlineMedium"
                            class={sectionTitleStyles}
                        >
                            Six packages, one shared core
                        </Text>
                        <Text
                            as="p"
                            textStyle="bodyLarge"
                            class={sectionSubtitleStyles}
                        >
                            One framework-agnostic core, one Pureform Panda CSS
                            preset, and thin 1:1 bindings for Solid 2 and React
                            19
                        </Text>
                    </div>

                    <div class={featuresGridStyles}>
                        <For each={FEATURES}>
                            {(feature) => (
                                <Link
                                    to="/docs/$"
                                    params={{ _splat: feature.splat }}
                                    class={cardLinkStyles}
                                >
                                    <Card
                                        variant="outlined"
                                        class={{ root: featureCardStyles }}
                                    >
                                        <div class={featureCardMetaStyles}>
                                            <span
                                                class={
                                                    featureCardTitleRowStyles
                                                }
                                            >
                                                <LucideIcon
                                                    icon={feature.icon}
                                                    size={16}
                                                />
                                                <span class={monoMetaStyles}>
                                                    {feature.packageName}
                                                </span>
                                            </span>
                                        </div>
                                        <Text
                                            as="h3"
                                            textStyle="titleMedium"
                                            class={css({ fontWeight: "500" })}
                                        >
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
                                        <span class={cardActionRowStyles}>
                                            <span>Read docs</span>
                                            <LucideIcon
                                                icon={ArrowRight}
                                                size={16}
                                            />
                                        </span>
                                    </Card>
                                </Link>
                            )}
                        </For>
                    </div>
                </section>

                <Separator />

                <section class={sectionStyles} aria-labelledby="guides-heading">
                    <div class={sectionHeaderStyles}>
                        <p class={sectionLabelStyles}>Documentation map</p>
                        <Text
                            as="h2"
                            id="guides-heading"
                            textStyle="headlineMedium"
                            class={sectionTitleStyles}
                        >
                            Diátaxis guides and reference
                        </Text>
                    </div>

                    <div class={guidesGridStyles}>
                        <For each={GUIDE_CARDS}>
                            {(guide) => (
                                <Link
                                    to="/docs/$"
                                    params={{ _splat: guide.splat }}
                                    class={cardLinkStyles}
                                >
                                    <Card
                                        variant="outlined"
                                        class={{ root: guideCardStyles }}
                                    >
                                        <div>
                                            <div class={guideCardHeaderStyles}>
                                                <span class={monoMetaStyles}>
                                                    {guide.kind}
                                                </span>
                                                <span class={monoMetaStyles}>
                                                    {guide.index}
                                                </span>
                                            </div>
                                            <Text
                                                as="h3"
                                                textStyle="titleMedium"
                                                class={css({
                                                    fontWeight: "500",
                                                })}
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
                                        <span class={cardActionRowStyles}>
                                            <span>Open</span>
                                            <LucideIcon
                                                icon={ArrowRight}
                                                size={16}
                                            />
                                        </span>
                                    </Card>
                                </Link>
                            )}
                        </For>
                    </div>
                </section>

                <section class={sectionStyles}>
                    <Card variant="outlined" class={{ root: ctaPanelStyles }}>
                        <div>
                            <Text
                                as="h2"
                                textStyle="headlineSmall"
                                class={sectionTitleStyles}
                            >
                                Start with a working Solid 2 docs app
                            </Text>
                            <Text
                                as="p"
                                textStyle="bodyMedium"
                                class={css({
                                    marginTop: "0.5rem",
                                    color: "onSurfaceVariant",
                                })}
                            >
                                Follow the getting-started tutorial or browse
                                the reference pages directly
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
                                    label="Start tutorial"
                                />
                            </Link>
                            <Link
                                to="/docs/$"
                                params={{ _splat: "" }}
                                class={linkNoUnderlineStyles}
                            >
                                <Button
                                    variant="outlined"
                                    label="Browse docs"
                                />
                            </Link>
                        </div>
                    </Card>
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
