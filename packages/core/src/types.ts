import type { TocEntry } from "@pureform-mdx/core";

import type { EditSourceConfig, ResolvedEditSource } from "./edit-source.js";
import type { FeedConfig } from "./feed.js";
import type { LinkCheckOptions } from "./link-check.js";
import type { OgImageOptions } from "./og.js";
import type { ReadingTime, ReadingTimeOptions } from "./reading-time.js";
import type { SitemapOptions } from "./sitemap.js";

export interface MetaJson {
    readonly title?: string | undefined;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly root?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly collapsible?: boolean | undefined;
    /**
     * Auto-generate an index page for this folder when no `index.mdx`/`index.md` exists.
     * Overrides the plugin-level `autoIndex` option (`false` disables, `true` forces).
     */
    readonly index?: boolean | undefined;
    /**
     * Ordering entries (Fumadocs-compatible):
     * - `"getting-started"` — page or subfolder slug
     * - `"..."` — remaining unspecified items (sorted alphabetically)
     * - `"!hidden-page"` — exclude item
     * - `"---Section Title---"` — visual separator
     * - `"[Label](https://example.com)"` — external link item
     */
    readonly pages?: readonly string[] | undefined;
}

export type PageTreeNode = PageTreeItem | PageTreeFolder | PageTreeSeparator;

export interface PageTreeItem {
    readonly type: "page";
    readonly name: string;
    readonly url: string;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly external?: boolean | undefined;
}

export interface PageTreeFolder {
    readonly type: "folder";
    readonly name: string;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly root?: boolean | undefined;
    readonly defaultOpen?: boolean | undefined;
    readonly collapsible?: boolean | undefined;
    readonly index?: PageTreeItem | undefined;
    readonly children: readonly PageTreeNode[];
}

export interface PageTreeSeparator {
    readonly type: "separator";
    readonly name?: string | undefined;
    readonly icon?: string | undefined;
}

export interface PageTreeRoot {
    readonly name: string;
    readonly children: readonly PageTreeNode[];
}

export interface I18nConfig {
    readonly languages: readonly string[];
    readonly defaultLanguage: string;
    /**
     * How the default language appears in URLs:
     * - `"default-locale"` (default): omit prefix for default language (`/docs/intro`, `/ja/docs/intro`)
     * - `"always"`: always include locale prefix (`/en/docs/intro`, `/ja/docs/intro`)
     * - `"never"`: do not include locale in URL
     */
    readonly hideLocale?: "default-locale" | "always" | "never" | undefined;
    /**
     * When a page is missing in a non-default locale, fall back to the default locale page.
     * Defaults to `true`.
     */
    readonly fallbackLanguage?: string | false | undefined;
}

export interface DocsVersionInfo {
    readonly id: string;
    readonly label?: string | undefined;
    readonly deprecated?: boolean | undefined;
}

export interface VersionsConfig {
    /** Ordered list of version identifiers or descriptors (e.g. `["v2", "v1"]`). */
    readonly versions: readonly (string | DocsVersionInfo)[];
    /** Default (latest) version identifier. Must be included in `versions`. */
    readonly defaultVersion: string;
    /**
     * How the default version appears in URLs:
     * - `"default-version"` (default): omit prefix for default version (`/docs/intro`, `/docs/v1/intro`)
     * - `"never"`: always include version prefix (`/docs/v2/intro`, `/docs/v1/intro`)
     * - `"always"`: omit version segment from URLs
     */
    readonly hideVersion?: "default-version" | "always" | "never" | undefined;
}

export interface DocsFrontmatter {
    readonly title: string;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly full?: boolean | undefined;
    readonly lastModified?: string | undefined;
    readonly editUrl?: string | false | undefined;
    readonly readingTime?: number | false | undefined;
    readonly ogImage?: string | false | undefined;
    readonly [key: string]: unknown;
}

export interface DocsRawPage<TModule = unknown> {
    /** Relative path from docs root, e.g. `"guides/getting-started.mdx"` or `"en/index.mdx"`. */
    readonly filePath: string;
    /** Frontmatter parsed from the MDX file (title is optional; falls back to humanized filename). */
    readonly frontmatter?: Readonly<Record<string, unknown>> | undefined;
    readonly toc?: readonly TocEntry[] | undefined;
    readonly load: () => Promise<TModule>;
    readonly markdown?: string | undefined;
    readonly readingTime?: ReadingTime | undefined;
    readonly lastModified?: string | undefined;
    readonly editUrl?: string | undefined;
    readonly editSource?: ResolvedEditSource | undefined;
    readonly ogImage?: string | undefined;
}

export interface DocsRawMeta {
    /** Relative path from docs root, e.g. `"meta.json"` or `"guides/meta.json"`. */
    readonly filePath: string;
    /** Parsed JSON object or raw JSON string. */
    readonly data: unknown;
}

export interface DocsPage<TModule = unknown> {
    readonly slugs: readonly string[];
    readonly url: string;
    readonly locale?: string | undefined;
    readonly version?: string | undefined;
    readonly filePath: string;
    readonly data: DocsFrontmatter;
    readonly toc: readonly TocEntry[];
    readonly load: () => Promise<TModule>;
    readonly markdown?: string | undefined;
    readonly readingTime?: ReadingTime | undefined;
    readonly lastModified?: string | undefined;
    readonly editUrl?: string | undefined;
    readonly editSource?: ResolvedEditSource | undefined;
    readonly ogImage?: string | undefined;
    readonly raw?: string | undefined;
}

export interface DocsSourceInput<TModule = unknown> {
    readonly baseUrl?: string | undefined;
    readonly title?: string | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly pages: readonly DocsRawPage<TModule>[];
    readonly metas?: readonly DocsRawMeta[] | undefined;
}

export interface DocsSource<TModule = unknown> {
    readonly baseUrl: string;
    readonly i18n?: I18nConfig | undefined;
    readonly versions?: VersionsConfig | undefined;
    getPage(
        slugs?: readonly string[],
        locale?: string,
        version?: string,
    ): DocsPage<TModule> | undefined;
    getPages(locale?: string, version?: string): readonly DocsPage<TModule>[];
    getPageTree(locale?: string, version?: string): PageTreeRoot;
    getLanguages(): readonly string[];
    getVersions(): readonly DocsVersionInfo[];
    generateParams(): readonly {
        readonly slug: readonly string[];
        readonly lang?: string | undefined;
        readonly version?: string | undefined;
    }[];
}

export interface BreadcrumbItem {
    readonly name: string;
    readonly url?: string | undefined;
}

export interface SidebarTab {
    readonly title: string;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly url: string;
    readonly urls: ReadonlySet<string>;
    readonly tree: PageTreeRoot;
}

export interface SearchHeading {
    readonly id: string;
    readonly content: string;
}

export interface SearchDocument {
    readonly id: string;
    readonly url: string;
    readonly title: string;
    readonly description?: string | undefined;
    readonly locale?: string | undefined;
    readonly tag?: string | undefined;
    readonly headings: readonly SearchHeading[];
    readonly content: string;
}

export interface SearchQuery {
    readonly query: string;
    readonly locale?: string | undefined;
    readonly tag?: string | undefined;
    readonly limit?: number | undefined;
}

export interface SearchHit {
    readonly id: string;
    readonly url: string;
    readonly type: "page" | "heading" | "text";
    readonly title: string;
    readonly content: string;
    readonly score: number;
    readonly breadcrumbs?: readonly string[] | undefined;
}

export interface SearchEngine<TSerialized = unknown> {
    readonly name: string;
    index(documents: readonly SearchDocument[]): Promise<void> | void;
    search(
        query: SearchQuery,
    ): Promise<readonly SearchHit[]> | readonly SearchHit[];
    serialize(): Promise<TSerialized> | TSerialized;
    deserialize(data: TSerialized): Promise<void> | void;
}

export interface SearchClient {
    search(query: SearchQuery): Promise<readonly SearchHit[]>;
}

export type DocsLinkPrefetch = boolean | "intent" | "viewport" | "render";

export interface DocsLinkProps {
    readonly href: string;
    readonly class?: string | undefined;
    readonly className?: string | undefined;
    readonly external?: boolean | undefined;
    readonly prefetch?: DocsLinkPrefetch | undefined;
    readonly "aria-current"?:
        | "page"
        | "step"
        | "location"
        | "date"
        | "time"
        | boolean
        | undefined;
    readonly onClick?: ((event: MouseEvent) => void) | undefined;
    readonly children?: unknown;
    readonly [key: string]: unknown;
}

export interface FrameworkAdapter<TLink = unknown> {
    readonly name: string;
    readonly usePathname: () => () => string;
    readonly useNavigate: () => (href: string) => void;
    readonly Link: TLink;
}

export interface LlmsOptions {
    readonly title?: string | undefined;
    readonly description?: string | undefined;
    readonly siteUrl?: string | undefined;
    readonly locale?: string | undefined;
    /** Suffix appended to page URLs for raw markdown links (default: `".md"`). */
    readonly markdownExtension?: string | undefined;
}

export interface GitLastUpdatedOptions {
    /** Enable git last-updated timestamp extraction (default: `true`). */
    readonly enabled?: boolean | undefined;
    /** Fall back to filesystem `mtime` when git history is unavailable (default: `false`). */
    readonly fallbackToFsMtime?: boolean | undefined;
}

/** @deprecated Use `EditSourceConfig` from `@pureform-docs/core`. */
export type EditLinkConfig = EditSourceConfig;

export interface PageFeedbackPayload {
    readonly url: string;
    readonly helpful: boolean;
    readonly comment?: string | undefined;
}

export interface CommandAction {
    readonly id: string;
    readonly title: string;
    readonly description?: string | undefined;
    readonly keywords?: readonly string[] | undefined;
    readonly group?: string | undefined;
    readonly shortcut?: string | undefined;
    readonly onSelect: () => void | Promise<void>;
}

export interface DocsConfig {
    readonly dir: string;
    readonly baseUrl?: string | undefined;
    /** Canonical public site origin used for sitemap, RSS/Atom feeds, and absolute OG URLs (e.g. `"https://docs.example.com"`). */
    readonly siteUrl?: string | undefined;
    readonly title?: string | undefined;
    readonly i18n?: I18nConfig | undefined;
    /** Optional versioned docs configuration (can be combined with `i18n`). */
    readonly versions?: VersionsConfig | undefined;
    readonly llms?: boolean | LlmsOptions | undefined;
    /** Auto-generate folder index pages from child frontmatters when no `index.mdx`/`index.md` exists (default: `true`). */
    readonly autoIndex?: boolean | undefined;
    /** Compute build-time reading time estimates for each page (default: `true`). */
    readonly readingTime?: boolean | ReadingTimeOptions | undefined;
    /** Compute git last-updated ISO timestamps for each page at build time (default: `true`). */
    readonly lastUpdated?: boolean | GitLastUpdatedOptions | undefined;
    /** Generate "Edit this page" URLs and provider metadata from each page's relative file path. */
    readonly editSource?: EditSourceConfig | undefined;
    /** @deprecated Use `editSource` instead. */
    readonly editLink?: EditSourceConfig | undefined;
    /** Validate internal links and `#heading` anchors at build time (default: `true`, warns on broken links). */
    readonly linkCheck?: boolean | LinkCheckOptions | undefined;
    /** Emit `sitemap.xml` at build time (requires `siteUrl` on the config or inside `SitemapOptions`). */
    readonly sitemap?:
        | boolean
        | (Omit<SitemapOptions, "siteUrl"> & {
              readonly siteUrl?: string | undefined;
          })
        | undefined;
    /** Emit `rss.xml` and/or `atom.xml` feeds at build time (requires `siteUrl` on the config or inside `FeedConfig`). */
    readonly feed?:
        | boolean
        | (Omit<FeedConfig, "siteUrl"> & {
              readonly siteUrl?: string | undefined;
          })
        | undefined;
    /** Generate build-time PNG Open Graph images via Satori + ResVG (default: `false`). */
    readonly og?: boolean | OgImageOptions | undefined;
}

export class DocsSourceError extends Error {
    readonly code:
        | "INVALID_META_JSON"
        | "INVALID_FRONTMATTER"
        | "DUPLICATE_SLUG"
        | "INVALID_I18N_CONFIG"
        | "INVALID_VERSIONS_CONFIG";
    readonly filePath?: string | undefined;

    constructor(
        code: DocsSourceError["code"],
        message: string,
        filePath?: string,
    ) {
        super(filePath ? `${message} (${filePath})` : message);
        this.name = "DocsSourceError";
        this.code = code;
        this.filePath = filePath;
    }
}
