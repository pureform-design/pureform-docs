import { DocsLayout, DocsPage } from "@pureform-docs/tanstack-router-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const Route = createFileRoute("/")({
    component: HomePage,
});

function HomePage(): ReactNode {
    return (
        <DocsLayout title="Pureform Docs — TanStack React">
            <DocsPage
                title="Pureform Docs — TanStack Start React"
                description="Framework-agnostic MDX documentation powered by Pureform and TanStack Start."
            >
                <p>
                    <Link to="/docs/$" params={{ _splat: "" }}>
                        Open Documentation →
                    </Link>
                </p>
            </DocsPage>
        </DocsLayout>
    );
}
