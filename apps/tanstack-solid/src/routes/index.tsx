import { createFileRoute, Link } from "@tanstack/solid-router";

export const Route = createFileRoute("/")({
    component: HomePage,
});

function HomePage() {
    return (
        <main>
            <h1>PureForm Docs — TanStack Start Solid 2</h1>
            <p>
                <Link to="/docs/$" params={{ _splat: "" }}>
                    Open Documentation
                </Link>
            </p>
        </main>
    );
}
