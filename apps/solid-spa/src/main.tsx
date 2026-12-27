import "../.pureform/styles.css";
import "./styles.css";
import {
    createBuiltinSearchEngine,
    createStaticSearchClient,
    normalizeUrl,
    type BuiltinSearchIndexData,
} from "@pureform-docs/core";
import {
    createHashAdapter,
    DocsLayout,
    DocsPage,
    DocsPageSkeleton,
    DocsProvider,
} from "@pureform-docs/solid-web";
import { PureformProvider } from "@pureform/solid-web";
import { render, type JSX } from "@solidjs/web";
import { createMemo, lazy, Loading, Show } from "solid-js";
import { serializedIndex } from "virtual:pureform-docs/search";
import { source } from "virtual:pureform-docs/source";

import { registry } from "../.pureform";

interface MdxMod {
    readonly default: () => JSX.Element;
}

const lazyPages = new Map<string, () => JSX.Element>();

function getLazyPage(
    page: NonNullable<ReturnType<typeof source.getPage>>,
): () => JSX.Element {
    const cached = lazyPages.get(page.url);
    if (cached) return cached;

    const Comp = lazy(() => page.load() as Promise<MdxMod>);
    lazyPages.set(page.url, Comp);
    return Comp;
}

const adapter = createHashAdapter("/docs");
const searchClient = createStaticSearchClient(
    () => serializedIndex as BuiltinSearchIndexData,
    createBuiltinSearchEngine(),
);

function App() {
    const pathname = adapter.usePathname();

    const activePage = createMemo(() => {
        const clean = normalizeUrl(pathname());
        const rel = clean.startsWith(source.baseUrl)
            ? clean.slice(source.baseUrl.length)
            : clean;
        const slugs = rel.split("/").filter(Boolean);
        return source.getPage(slugs) ?? source.getPage([]);
    });

    const Content = createMemo(() => {
        const page = activePage();
        return page ? getLazyPage(page) : undefined;
    });

    return (
        <PureformProvider registry={registry}>
            <DocsProvider
                adapter={adapter}
                tree={source.getPageTree()}
                searchClient={searchClient}
            >
                <DocsLayout title="Pureform Docs">
                    <Show
                        when={activePage()}
                        fallback={
                            <DocsPage title="Not Found">
                                <p>
                                    The requested documentation page does not
                                    exist.
                                </p>
                            </DocsPage>
                        }
                    >
                        {(page) => (
                            <DocsPage
                                title={page().data.title}
                                description={page().data.description}
                                toc={page().toc}
                                full={page().data.full}
                            >
                                <Loading fallback={<DocsPageSkeleton />}>
                                    <Show when={Content()} keyed>
                                        {(Comp) => <Comp />}
                                    </Show>
                                </Loading>
                            </DocsPage>
                        )}
                    </Show>
                </DocsLayout>
            </DocsProvider>
        </PureformProvider>
    );
}

const root = document.getElementById("root");
if (root) {
    render(() => <App />, root);
}
