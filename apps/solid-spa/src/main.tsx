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
    DocsProvider,
} from "@pureform-docs/solid";
import { PureformProvider } from "@pureform/solid";
import { render, type JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { serializedIndex } from "virtual:pureform-docs/search";
import { source } from "virtual:pureform-docs/source";

import { registry } from "../.pureform";

interface MdxMod {
    readonly default: () => JSX.Element;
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

    const [Content, setContent] = createSignal<(() => JSX.Element) | undefined>(
        undefined,
    );

    let requestId = 0;

    createEffect(
        () => activePage(),
        (page) => {
            const current = ++requestId;
            if (!page) {
                setContent(() => undefined);
                return;
            }
            void (page.load() as Promise<MdxMod>).then((mod) => {
                if (current === requestId) {
                    setContent(() => mod.default);
                }
            });
        },
    );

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
                                loading={!Content()}
                            >
                                <Show when={Content()} keyed>
                                    {(Comp) => <Comp />}
                                </Show>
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
