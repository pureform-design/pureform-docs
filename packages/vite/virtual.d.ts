declare module "virtual:pureform-docs/source" {
    import type {
        DocsPage,
        DocsSource,
        PageTreeRoot,
    } from "@pureform-docs/core";

    export const source: DocsSource;
    export const tree: PageTreeRoot;
    export const pages: readonly DocsPage[];
    export const siteUrl: string | undefined;
}

declare module "virtual:pureform-docs/search" {
    import type { SearchDocument } from "@pureform-docs/core";

    export const documents: readonly SearchDocument[];
    export const serializedIndex: unknown;
}

declare module "virtual:pureform-docs/llms" {
    export const llmsTxt: string;
    export const llmsFullTxt: string;
    export const markdownBySlug: Readonly<Record<string, string>>;
}
