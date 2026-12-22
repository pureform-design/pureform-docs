import { DocsLayout, DocsPage } from "@pureform-docs/tanstack-router-solid";
import { createFileRoute, Link } from "@tanstack/solid-router";

export const Route = createFileRoute("/")({
    component: HomePage,
});

function HomePage() {
    return (
        <DocsLayout title="Pureform Docs — TanStack Solid">
            <DocsPage
                title="Pureform Docs — TanStack Start Solid 2"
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
