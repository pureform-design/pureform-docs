import { css } from "$css";
import { Button } from "@pureform/solid/button";
import { Card } from "@pureform/solid/card";
import { Text } from "@pureform/solid/text";
import { createFileRoute, Link } from "@tanstack/solid-router";

const homeStyles = css({
    maxWidth: "52rem",
    marginInline: "auto",
    paddingBlock: { base: "2rem", md: "4rem" },
    paddingInline: { base: "1rem", md: "1.5rem" },
});

const actionsStyles = css({
    display: "flex",
    flexWrap: "wrap",
    gap: "0.75rem",
    marginTop: "1.5rem",
});

const gridStyles = css({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 15rem), 1fr))",
    gap: "1rem",
    marginTop: "2.5rem",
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
    return (
        <main class={homeStyles}>
            <Text as="h1" textStyle="displaySmall">
                Pureform Docs
            </Text>
            <Text as="p" textStyle="bodyLarge">
                A modular, framework-agnostic documentation framework built on{" "}
                <code>@pureform</code> and <code>@pureform-mdx</code>, styled
                with Panda CSS, targeting Solid 2 (standalone &amp; Start mode)
                and TanStack Start (React &amp; Solid 2).
            </Text>
            <div class={actionsStyles}>
                <Link to="/docs/$" params={{ _splat: "" }}>
                    <Button variant="filled" label="Read the Docs" />
                </Link>
                <Link
                    to="/docs/$"
                    params={{ _splat: "tutorials/getting-started" }}
                >
                    <Button variant="outlined" label="Getting Started" />
                </Link>
                <Button
                    as="a"
                    variant="outlined"
                    href="/llms.txt"
                    label="llms.txt"
                />
            </div>
            <section class={gridStyles}>
                <Card
                    variant="outlined"
                    headline="Framework-Agnostic Core"
                    supportingText="Page trees, frontmatter schemas, search indexing, i18n, and llms.txt generation live in @pureform-docs/core with zero UI framework dependencies."
                />
                <Card
                    variant="outlined"
                    headline="Panda CSS & Pureform Tokens"
                    supportingText="@pureform-docs/preset styles both Solid 2 and React UI kits using Pureform Material tokens with zero runtime style overhead."
                />
                <Card
                    variant="outlined"
                    headline="Start Mode & TanStack Start"
                    supportingText="First-class adapters for Solid Start (router-agnostic + TanStack & Solid Router subpaths) and TanStack Start for both React and Solid 2."
                />
            </section>
        </main>
    );
}
