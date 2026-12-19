import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const Route = createFileRoute("/")({
    component: HomePage,
});

function HomePage(): ReactNode {
    return (
        <main>
            <h1>PureForm Docs — TanStack Start React</h1>
            <p>
                <Link to="/docs/$" params={{ _splat: "" }}>
                    Open Documentation
                </Link>
            </p>
        </main>
    );
}
