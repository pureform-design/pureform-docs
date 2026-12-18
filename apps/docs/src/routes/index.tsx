import { css } from "$css";
import { createFileRoute, Link } from "@tanstack/solid-router";

const homeStyles = css({
    maxWidth: "52rem",
    marginInline: "auto",
    paddingBlock: "4rem",
    paddingInline: "1.5rem",
});

const titleStyles = css({
    fontSize: "2.5rem",
    fontWeight: "700",
    lineHeight: "1.15",
    marginBottom: "1rem",
    color: "onSurface",
});

const leadStyles = css({
    fontSize: "1.125rem",
    lineHeight: "1.6",
    color: "onSurfaceVariant",
});

const actionsStyles = css({
    display: "flex",
    flexWrap: "wrap",
    gap: "0.75rem",
    marginTop: "1.5rem",
});

const actionLinkStyles = css({
    display: "inline-block",
    paddingBlock: "0.6rem",
    paddingInline: "1.1rem",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    borderRadius: "0.5rem",
    backgroundColor: "surfaceContainerLow",
    color: "onSurface",
    textDecoration: "none",
    fontWeight: "500",
    _hover: {
        backgroundColor: "surfaceContainer",
    },
});

const primaryActionStyles = css({
    display: "inline-block",
    paddingBlock: "0.6rem",
    paddingInline: "1.1rem",
    borderRadius: "0.5rem",
    backgroundColor: "primary",
    color: "onPrimary",
    textDecoration: "none",
    fontWeight: "600",
});

const gridStyles = css({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(15rem, 1fr))",
    gap: "1rem",
    marginTop: "2.5rem",
});

const cardStyles = css({
    padding: "1.25rem",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "outlineVariant",
    borderRadius: "0.75rem",
    backgroundColor: "surfaceContainerLow",
});

const cardHeadingStyles = css({
    marginTop: "0",
    marginBottom: "0.5rem",
    fontSize: "1.05rem",
    fontWeight: "600",
    color: "onSurface",
});

const cardBodyStyles = css({
    margin: "0",
    fontSize: "0.9375rem",
    lineHeight: "1.6",
    color: "onSurfaceVariant",
});

export const Route = createFileRoute("/")({
    head: () => ({
        meta: [
            { title: "PureForm Docs — Framework-Agnostic MDX Documentation" },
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
    return (
        <main class={homeStyles}>
            <h1 class={titleStyles}>PureForm Docs</h1>
            <p class={leadStyles}>
                A modular, framework-agnostic documentation framework built on{" "}
                <code>@pureform</code> and <code>@pureform-mdx</code>, styled
                with Panda CSS, targeting Solid 2 (standalone &amp; Start mode)
                and TanStack Start (React &amp; Solid 2).
            </p>
            <div class={actionsStyles}>
                <Link
                    to="/docs/$"
                    params={{ _splat: "" }}
                    class={primaryActionStyles}
                >
                    Read the Docs
                </Link>
                <Link
                    to="/docs/$"
                    params={{ _splat: "guides/getting-started" }}
                    class={actionLinkStyles}
                >
                    Getting Started
                </Link>
                <a href="/llms.txt" class={actionLinkStyles}>
                    llms.txt
                </a>
            </div>
            <section class={gridStyles}>
                <article class={cardStyles}>
                    <h2 class={cardHeadingStyles}>Framework-Agnostic Core</h2>
                    <p class={cardBodyStyles}>
                        Page trees, frontmatter schemas, search indexing, i18n,
                        and <code>llms.txt</code> generation live in{" "}
                        <code>@pureform-docs/core</code> with zero UI framework
                        dependencies.
                    </p>
                </article>
                <article class={cardStyles}>
                    <h2 class={cardHeadingStyles}>
                        Panda CSS &amp; PureForm Tokens
                    </h2>
                    <p class={cardBodyStyles}>
                        <code>@pureform-docs/preset-panda</code> styles both
                        Solid 2 and React UI kits using PureForm Material tokens
                        with zero runtime style overhead.
                    </p>
                </article>
                <article class={cardStyles}>
                    <h2 class={cardHeadingStyles}>
                        Start Mode &amp; TanStack Start
                    </h2>
                    <p class={cardBodyStyles}>
                        First-class adapters for Solid Start (router-agnostic +
                        TanStack &amp; Solid Router subpaths) and TanStack Start
                        for both React and Solid 2.
                    </p>
                </article>
            </section>
        </main>
    );
}
