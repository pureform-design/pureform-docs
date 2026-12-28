import {
    resolveAskAiClient,
    type AskAiClient,
    type DocsLinkPrefetch,
    type I18nConfig,
    type PageTreeRoot,
    type SearchClient,
    type VersionsConfig,
} from "@pureform-docs/core";
import {
    createMdxComponents,
    docsComponents,
    MDXProvider,
    type LinkComponentProps,
    type MDXComponents,
} from "@pureform-mdx/solid-web";
import type { JSX } from "@solidjs/web";
import {
    createContext,
    createEffect,
    createSignal,
    Show,
    useContext,
    type Accessor,
} from "solid-js";

import {
    createBrowserAdapter,
    type SolidFrameworkAdapter,
} from "./adapters.js";
import { CodeCite, LlmOnly } from "./components/CodeCite.js";
import { CodeTabs } from "./components/CodeTabs.js";
import { TypeTable } from "./components/TypeTable.js";

export type IconResolver = (name: string) => JSX.Element;

export interface DocsContextValue {
    readonly adapter: SolidFrameworkAdapter;
    readonly tree: Accessor<PageTreeRoot>;
    readonly searchClient: Accessor<SearchClient | undefined>;
    readonly aiClient: Accessor<AskAiClient | undefined>;
    readonly iconResolver: Accessor<IconResolver | undefined>;
    readonly locale: Accessor<string | undefined>;
    readonly languages: Accessor<readonly string[]>;
    readonly onLocaleChange: (locale: string) => void;
    readonly i18n: Accessor<I18nConfig | undefined>;
    readonly baseUrl: Accessor<string | undefined>;
    readonly siteUrl: Accessor<string | undefined>;
    readonly versions: Accessor<VersionsConfig | undefined>;
    readonly version: Accessor<string | undefined>;
    readonly onVersionChange: ((version: string) => void) | undefined;
    readonly prefetch: Accessor<DocsLinkPrefetch | undefined>;
    readonly searchOpen: Accessor<boolean>;
    readonly setSearchOpen: (open: boolean) => void;
    readonly aiOpen: Accessor<boolean>;
    readonly setAiOpen: (open: boolean) => void;
    readonly sidebarOpen: Accessor<boolean>;
    readonly setSidebarOpen: (open: boolean) => void;
}

const DocsContext = createContext<DocsContextValue | undefined>(undefined);

export function useDocsContext(): DocsContextValue {
    const ctx = useContext(DocsContext);
    if (!ctx) {
        throw new Error(
            "[@pureform-docs/solid] useDocsContext() must be called inside <DocsProvider>.",
        );
    }
    return ctx;
}

export interface DocsProviderProps {
    readonly adapter?: SolidFrameworkAdapter | undefined;
    readonly tree: PageTreeRoot;
    readonly searchClient?: SearchClient | undefined;
    /**
     * Single `AskAiClient`, or an ordered fallback list (e.g. `[browserAi, webLlm]`)
     * resolved on the client via `resolveAskAiClient()` so unsupported runtimes
     * fall back automatically and hide Ask AI when none are available.
     */
    readonly aiClient?: AskAiClient | readonly AskAiClient[] | undefined;
    readonly iconResolver?: IconResolver | undefined;
    readonly locale?: string | undefined;
    readonly languages?: readonly string[] | undefined;
    readonly onLocaleChange?: ((locale: string) => void) | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly baseUrl?: string | undefined;
    readonly siteUrl?: string | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly version?: string | undefined;
    readonly onVersionChange?: ((version: string) => void) | undefined;
    /** Default link prefetch strategy forwarded to sidebar, footer, and MDX links. */
    readonly prefetch?: DocsLinkPrefetch | undefined;
    readonly mdxComponents?: MDXComponents | undefined;
    readonly children?: JSX.Element;
}

function isAiClientList(
    value: AskAiClient | readonly AskAiClient[] | undefined,
): value is readonly AskAiClient[] {
    return Array.isArray(value);
}

export function DocsProvider(props: DocsProviderProps): JSX.Element {
    const adapter = props.adapter ?? createBrowserAdapter();
    const [searchOpen, setSearchOpen] = createSignal(false);
    const [aiOpen, setAiOpen] = createSignal(false);
    const [sidebarOpen, setSidebarOpen] = createSignal(false);
    const [resolvedAiClient, setResolvedAiClient] = createSignal<
        AskAiClient | undefined
    >(undefined);

    createEffect(
        () => props.aiClient,
        (candidate) => {
            if (!isAiClientList(candidate)) {
                setResolvedAiClient(undefined);
                return;
            }
            let cancelled = false;
            setResolvedAiClient(undefined);
            void resolveAskAiClient(candidate).then((selected) => {
                if (!cancelled) {
                    setResolvedAiClient(selected);
                }
            });
            return () => {
                cancelled = true;
            };
        },
    );

    const activeAiClient = (): AskAiClient | undefined => {
        const candidate = props.aiClient;
        return isAiClientList(candidate) ? resolvedAiClient() : candidate;
    };

    const value: DocsContextValue = {
        adapter,
        tree: () => props.tree,
        searchClient: () => props.searchClient,
        aiClient: activeAiClient,
        iconResolver: () => props.iconResolver,
        locale: () => props.locale,
        languages: () => props.languages ?? [],
        onLocaleChange: (next) => props.onLocaleChange?.(next),
        i18n: () => props.i18n,
        baseUrl: () => props.baseUrl,
        siteUrl: () => props.siteUrl,
        versions: () => props.versions,
        version: () => props.version,
        get onVersionChange() {
            return props.onVersionChange;
        },
        prefetch: () => props.prefetch,
        searchOpen,
        setSearchOpen,
        aiOpen,
        setAiOpen,
        sidebarOpen,
        setSidebarOpen,
    };

    const MdxLink = (linkProps: LinkComponentProps): JSX.Element => {
        const Link = adapter.Link;
        return (
            <Show
                when={
                    linkProps.href && !linkProps.href.startsWith("#")
                        ? linkProps.href
                        : undefined
                }
                fallback={
                    <a
                        {...(linkProps as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                    >
                        {linkProps.children}
                    </a>
                }
            >
                {(href) => (
                    <Link
                        {...(linkProps as Record<string, unknown>)}
                        href={href()}
                        prefetch={
                            (linkProps as { prefetch?: DocsLinkPrefetch })
                                .prefetch ?? props.prefetch
                        }
                    >
                        {linkProps.children}
                    </Link>
                )}
            </Show>
        );
    };

    const components: MDXComponents = {
        ...createMdxComponents({ linkComponent: MdxLink }),
        ...docsComponents,
        CodeCite,
        CodeTabs,
        LlmOnly,
        TypeTable,
        ...props.mdxComponents,
    };

    return (
        <DocsContext value={value}>
            <MDXProvider components={components}>{props.children}</MDXProvider>
        </DocsContext>
    );
}
