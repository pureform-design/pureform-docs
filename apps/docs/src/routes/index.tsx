import { createFileRoute, Link } from "@tanstack/solid-router";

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
        <main class="pf-home">
            <h1>PureForm Docs</h1>
            <p>
                A modular, framework-agnostic documentation framework built on{" "}
                <code>@pureform</code> and <code>@pureform-mdx</code>, targeting
                Solid 2 (standalone &amp; Start mode) and TanStack Start (React
                &amp; Solid 2).
            </p>
            <div class="pf-home-actions">
                <Link to="/docs/$" params={{ _splat: "" }} class="pf-home-link">
                    Read the Docs
                </Link>
                <Link
                    to="/docs/$"
                    params={{ _splat: "guides/getting-started" }}
                    class="pf-home-link"
                >
                    Getting Started
                </Link>
                <a href="/llms.txt" class="pf-home-link">
                    llms.txt
                </a>
            </div>
            <section class="pf-home-grid">
                <article class="pf-home-card">
                    <h2>Framework-Agnostic Core</h2>
                    <p>
                        Page trees, frontmatter schemas, search indexing, i18n,
                        and <code>llms.txt</code> generation live in{" "}
                        <code>@pureform-docs/core</code> with zero UI framework
                        dependencies.
                    </p>
                </article>
                <article class="pf-home-card">
                    <h2>Solid 2 &amp; React UI Kits</h2>
                    <p>
                        Plug into <code>@pureform-docs/solid</code> or{" "}
                        <code>@pureform-docs/react</code> with any router via a
                        tiny <code>FrameworkAdapter</code> contract.
                    </p>
                </article>
                <article class="pf-home-card">
                    <h2>Start Mode &amp; TanStack Start</h2>
                    <p>
                        First-class adapters for Solid Start (router-agnostic +
                        TanStack &amp; Solid Router subpaths) and TanStack Start
                        for both React and Solid 2.
                    </p>
                </article>
            </section>
        </main>
    );
}
