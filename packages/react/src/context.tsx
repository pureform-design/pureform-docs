"use client";

import type {
    AskAiClient,
    I18nConfig,
    PageTreeRoot,
    SearchClient,
    SearchQuery,
    VersionsConfig,
} from "@pureform-docs/core";
import {
    createMdxComponents,
    docsComponents,
    MDXProvider,
    type LinkComponentProps,
    type MDXComponents,
} from "@pureform-mdx/react";
import {
    createContext,
    useContext,
    useMemo,
    useState,
    type ComponentProps,
    type ReactNode,
} from "react";

import type { ReactFrameworkAdapter } from "./adapters.js";
import { CodeTabs } from "./components/CodeTabs.js";
import { TypeTable } from "./components/TypeTable.js";

export type IconResolver = (iconName: string) => ReactNode;

export interface DocsContextValue {
    readonly adapter: ReactFrameworkAdapter;
    readonly tree: PageTreeRoot;
    readonly searchClient?: SearchClient | undefined;
    readonly searchOptions?: Omit<SearchQuery, "query"> | undefined;
    readonly aiClient?: AskAiClient | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly locale?: string | undefined;
    readonly baseUrl?: string | undefined;
    readonly siteUrl?: string | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly version?: string | undefined;
    readonly onVersionChange?: ((version: string) => void) | undefined;
    readonly iconResolver?: IconResolver | undefined;
    readonly searchOpen: boolean;
    readonly setSearchOpen: (open: boolean) => void;
    readonly aiOpen: boolean;
    readonly setAiOpen: (open: boolean) => void;
    readonly sidebarOpen: boolean;
    readonly setSidebarOpen: (open: boolean) => void;
}

const DocsContext = createContext<DocsContextValue | undefined>(undefined);

export function useDocsContext(): DocsContextValue {
    const ctx = useContext(DocsContext);
    if (!ctx) {
        throw new Error(
            "useDocsContext() must be called inside <DocsProvider>.",
        );
    }
    return ctx;
}

export interface DocsProviderProps {
    readonly adapter: ReactFrameworkAdapter;
    readonly tree: PageTreeRoot;
    readonly searchClient?: SearchClient | undefined;
    readonly searchOptions?: Omit<SearchQuery, "query"> | undefined;
    readonly aiClient?: AskAiClient | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly locale?: string | undefined;
    readonly baseUrl?: string | undefined;
    readonly siteUrl?: string | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly version?: string | undefined;
    readonly onVersionChange?: ((version: string) => void) | undefined;
    readonly iconResolver?: IconResolver | undefined;
    readonly mdxComponents?: ComponentProps<typeof MDXProvider>["components"];
    readonly children?: ReactNode;
}

/**
 * Root documentation context provider. Wraps children in `@pureform-mdx/react`'s
 * `<MDXProvider>` and exposes router adapter, page tree, search client, and UI state.
 */
export function DocsProvider(props: DocsProviderProps): ReactNode {
    const [searchOpen, setSearchOpen] = useState(false);
    const [aiOpen, setAiOpen] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const value = useMemo<DocsContextValue>(
        () => ({
            adapter: props.adapter,
            tree: props.tree,
            searchClient: props.searchClient,
            searchOptions: props.searchOptions,
            aiClient: props.aiClient,
            i18n: props.i18n,
            locale: props.locale,
            baseUrl: props.baseUrl,
            siteUrl: props.siteUrl,
            versions: props.versions,
            version: props.version,
            onVersionChange: props.onVersionChange,
            iconResolver: props.iconResolver,
            searchOpen,
            setSearchOpen,
            aiOpen,
            setAiOpen,
            sidebarOpen,
            setSidebarOpen,
        }),
        [
            props.adapter,
            props.tree,
            props.searchClient,
            props.searchOptions,
            props.aiClient,
            props.i18n,
            props.locale,
            props.baseUrl,
            props.siteUrl,
            props.versions,
            props.version,
            props.onVersionChange,
            props.iconResolver,
            searchOpen,
            aiOpen,
            sidebarOpen,
        ],
    );

    const components = useMemo<MDXComponents>(() => {
        const AdapterLink = props.adapter.Link;
        const MdxLink = (linkProps: LinkComponentProps): ReactNode => {
            const { href, children, ...rest } = linkProps;
            if (!href || href.startsWith("#")) {
                return (
                    <a {...rest} href={href}>
                        {children}
                    </a>
                );
            }
            return (
                <AdapterLink {...rest} href={href}>
                    {children}
                </AdapterLink>
            );
        };
        return {
            ...createMdxComponents({ linkComponent: MdxLink }),
            ...docsComponents,
            CodeTabs,
            TypeTable,
            ...props.mdxComponents,
        };
    }, [props.adapter.Link, props.mdxComponents]);

    return (
        <DocsContext.Provider value={value}>
            <MDXProvider components={components}>{props.children}</MDXProvider>
        </DocsContext.Provider>
    );
}
