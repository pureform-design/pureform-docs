import { normalizeUrl } from "./nav.js";
import { escapeXml } from "./sitemap.js";
import type { DocsPage, DocsSource } from "./types.js";

export type FeedFormat = "rss" | "atom";

export interface FeedOptions {
    /** Canonical site origin, e.g. `"https://docs.example.com"`. */
    readonly siteUrl: string;
    readonly title?: string | undefined;
    readonly description?: string | undefined;
    readonly language?: string | undefined;
    readonly locale?: string | undefined;
    /** Path where the feed is hosted (default: `"/rss.xml"` for RSS, `"/atom.xml"` for Atom). */
    readonly feedPath?: string | undefined;
    /** Optional URL prefixes or RegExps to include (e.g. `["/docs/changelog"]`). */
    readonly include?: readonly (string | RegExp)[] | undefined;
    /** Optional URL prefixes or RegExps to exclude. */
    readonly exclude?: readonly (string | RegExp)[] | undefined;
    /** Maximum number of items to include (default: `50`). */
    readonly limit?: number | undefined;
}

export interface FeedConfig extends FeedOptions {
    /** Emit RSS 2.0 feed at `rss.xml` (default: `true`). */
    readonly rss?: boolean | undefined;
    /** Emit Atom 1.0 feed at `atom.xml` (default: `true`). */
    readonly atom?: boolean | undefined;
}

function joinSiteUrl(siteUrl: string, path: string): string {
    const base = siteUrl.replace(/\/+$/, "");
    const cleanPath = normalizeUrl(path);
    return `${base}${cleanPath}`;
}

function matchesAny(
    url: string,
    patterns: readonly (string | RegExp)[],
): boolean {
    const normalized = normalizeUrl(url);
    return patterns.some((pattern) =>
        typeof pattern === "string"
            ? normalized === pattern || normalized.startsWith(pattern)
            : pattern.test(normalized),
    );
}

function parseTimestamp(value?: string): number | undefined {
    if (!value) return undefined;
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? undefined : ms;
}

function selectFeedPages<TModule>(
    source: DocsSource<TModule>,
    options: FeedOptions,
): readonly DocsPage<TModule>[] {
    let pages = [...source.getPages(options.locale)];

    if (options.include && options.include.length > 0) {
        pages = pages.filter((page) => matchesAny(page.url, options.include!));
    }
    if (options.exclude && options.exclude.length > 0) {
        pages = pages.filter((page) => !matchesAny(page.url, options.exclude!));
    }

    // Sort newest-first by lastModified; pages without timestamps follow in URL order.
    pages.sort((a, b) => {
        const tsA = parseTimestamp(a.lastModified);
        const tsB = parseTimestamp(b.lastModified);
        if (tsA !== undefined && tsB !== undefined) {
            return tsB - tsA || a.url.localeCompare(b.url);
        }
        if (tsA !== undefined) return -1;
        if (tsB !== undefined) return 1;
        return a.url.localeCompare(b.url);
    });

    const limit = options.limit ?? 50;
    return limit > 0 ? pages.slice(0, limit) : pages;
}

export function buildRssFeed<TModule>(
    source: DocsSource<TModule>,
    options: FeedOptions,
): string {
    const pages = selectFeedPages(source, options);
    const title =
        options.title ?? source.getPageTree(options.locale).name ?? "Docs";
    const description = options.description ?? `${title} documentation updates`;
    const siteLink = joinSiteUrl(options.siteUrl, source.baseUrl);
    const feedLink = joinSiteUrl(
        options.siteUrl,
        options.feedPath ?? "/rss.xml",
    );

    const latestMs = pages
        .map((page) => parseTimestamp(page.lastModified))
        .find((ts): ts is number => ts !== undefined);

    const channelLines: string[] = [
        `    <title>${escapeXml(title)}</title>`,
        `    <link>${escapeXml(siteLink)}</link>`,
        `    <description>${escapeXml(description)}</description>`,
        `    <atom:link href="${escapeXml(feedLink)}" rel="self" type="application/rss+xml" />`,
    ];

    if (options.language) {
        channelLines.push(
            `    <language>${escapeXml(options.language)}</language>`,
        );
    }
    if (latestMs !== undefined) {
        channelLines.push(
            `    <lastBuildDate>${new Date(latestMs).toUTCString()}</lastBuildDate>`,
        );
    }

    for (const page of pages) {
        const itemLink = joinSiteUrl(options.siteUrl, page.url);
        const itemParts: string[] = [
            `      <title>${escapeXml(page.data.title)}</title>`,
            `      <link>${escapeXml(itemLink)}</link>`,
            `      <guid isPermaLink="true">${escapeXml(itemLink)}</guid>`,
        ];
        if (page.data.description) {
            itemParts.push(
                `      <description>${escapeXml(page.data.description)}</description>`,
            );
        }
        const ts = parseTimestamp(page.lastModified);
        if (ts !== undefined) {
            itemParts.push(
                `      <pubDate>${new Date(ts).toUTCString()}</pubDate>`,
            );
        }
        channelLines.push(`    <item>\n${itemParts.join("\n")}\n    </item>`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n${channelLines.join("\n")}\n  </channel>\n</rss>\n`;
}

export function buildAtomFeed<TModule>(
    source: DocsSource<TModule>,
    options: FeedOptions,
): string {
    const pages = selectFeedPages(source, options);
    const title =
        options.title ?? source.getPageTree(options.locale).name ?? "Docs";
    const siteLink = joinSiteUrl(options.siteUrl, source.baseUrl);
    const feedLink = joinSiteUrl(
        options.siteUrl,
        options.feedPath ?? "/atom.xml",
    );

    const latestMs = pages
        .map((page) => parseTimestamp(page.lastModified))
        .find((ts): ts is number => ts !== undefined);
    const updatedIso = new Date(latestMs ?? 0).toISOString();

    const feedLines: string[] = [
        `  <id>${escapeXml(siteLink)}</id>`,
        `  <title>${escapeXml(title)}</title>`,
        `  <updated>${updatedIso}</updated>`,
        `  <link href="${escapeXml(feedLink)}" rel="self" type="application/atom+xml" />`,
        `  <link href="${escapeXml(siteLink)}" rel="alternate" type="text/html" />`,
    ];

    if (options.description) {
        feedLines.push(
            `  <subtitle>${escapeXml(options.description)}</subtitle>`,
        );
    }

    for (const page of pages) {
        const entryLink = joinSiteUrl(options.siteUrl, page.url);
        const ts = parseTimestamp(page.lastModified);
        const entryUpdated = new Date(ts ?? latestMs ?? 0).toISOString();

        const entryParts: string[] = [
            `    <id>${escapeXml(entryLink)}</id>`,
            `    <title>${escapeXml(page.data.title)}</title>`,
            `    <link href="${escapeXml(entryLink)}" rel="alternate" type="text/html" />`,
            `    <updated>${entryUpdated}</updated>`,
        ];
        if (page.data.description) {
            entryParts.push(
                `    <summary>${escapeXml(page.data.description)}</summary>`,
            );
        }
        feedLines.push(`  <entry>\n${entryParts.join("\n")}\n  </entry>`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n${feedLines.join("\n")}\n</feed>\n`;
}

export function createFeedHandler<TModule>(
    source: DocsSource<TModule>,
    options: FeedOptions & { readonly format?: FeedFormat | undefined },
): (request: Request) => Response {
    return (request: Request) => {
        const pathname = new URL(request.url).pathname;
        const format: FeedFormat =
            options.format ??
            (pathname.endsWith(".atom") || pathname.endsWith("atom.xml")
                ? "atom"
                : "rss");

        const body =
            format === "atom"
                ? buildAtomFeed(source, options)
                : buildRssFeed(source, options);

        return new Response(body, {
            status: 200,
            headers: {
                "content-type":
                    format === "atom"
                        ? "application/atom+xml; charset=utf-8"
                        : "application/rss+xml; charset=utf-8",
                "cache-control": "public, max-age=300",
            },
        });
    };
}
