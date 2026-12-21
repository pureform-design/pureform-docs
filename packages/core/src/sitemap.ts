import { normalizeUrl } from "./nav.js";
import type { DocsPage, DocsSource } from "./types.js";

export type SitemapChangeFreq =
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";

export interface SitemapUrlEntry {
    readonly url: string;
    readonly lastModified?: string | undefined;
    readonly changeFreq?: SitemapChangeFreq | undefined;
    readonly priority?: number | undefined;
}

export interface SitemapOptions {
    /** Canonical site origin, e.g. `"https://docs.example.com"`. */
    readonly siteUrl: string;
    /** Optional single locale to include. When omitted, all configured languages are included with `xhtml:link` alternates. */
    readonly locale?: string | undefined;
    readonly defaultChangeFreq?: SitemapChangeFreq | undefined;
    readonly defaultPriority?: number | undefined;
    /** Extra non-docs URLs (relative or absolute) to append to the sitemap. */
    readonly extraUrls?: readonly SitemapUrlEntry[] | undefined;
    /** URL prefixes or RegExps to omit from the sitemap. */
    readonly exclude?: readonly (string | RegExp)[] | undefined;
}

export function escapeXml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function joinSiteUrl(siteUrl: string, pathOrUrl: string): string {
    if (/^https?:\/\//i.test(pathOrUrl)) {
        return pathOrUrl;
    }
    const base = siteUrl.replace(/\/+$/, "");
    const cleanPath = normalizeUrl(pathOrUrl);
    return `${base}${cleanPath}`;
}

function isExcluded(
    url: string,
    patterns?: readonly (string | RegExp)[],
): boolean {
    if (!patterns || patterns.length === 0) return false;
    const normalized = normalizeUrl(url);
    return patterns.some((pattern) =>
        typeof pattern === "string"
            ? normalized === pattern || normalized.startsWith(pattern)
            : pattern.test(normalized),
    );
}

function formatPriority(priority: number): string {
    const clamped = Math.min(1, Math.max(0, priority));
    return clamped.toFixed(1);
}

function formatLastMod(value?: string): string | undefined {
    if (!value) return undefined;
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) return undefined;
    return new Date(parsed).toISOString();
}

export function buildSitemapXml<TModule>(
    source: DocsSource<TModule>,
    options: SitemapOptions,
): string {
    const rawLanguages = options.locale
        ? [options.locale]
        : source.getLanguages();
    const languages: readonly (string | undefined)[] =
        rawLanguages.length > 0 ? rawLanguages : [undefined];
    const isMultiLang = rawLanguages.length > 1;

    // Group pages by slug key so multi-locale sites can emit xhtml:link hreflang alternates.
    const slugAlternates = new Map<
        string,
        readonly { readonly lang: string; readonly href: string }[]
    >();
    const pagesByLang = new Map<
        string | undefined,
        readonly DocsPage<TModule>[]
    >();

    for (const lang of languages) {
        const pages = source
            .getPages(lang)
            .filter((page) => !isExcluded(page.url, options.exclude));
        pagesByLang.set(lang, pages);

        if (isMultiLang && lang !== undefined) {
            for (const page of pages) {
                const key = page.slugs.join("/");
                const list = slugAlternates.get(key) ?? [];
                slugAlternates.set(key, [
                    ...list,
                    { lang, href: joinSiteUrl(options.siteUrl, page.url) },
                ]);
            }
        }
    }

    const xmlns = isMultiLang
        ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"'
        : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

    const entries: string[] = [];
    const seenLocs = new Set<string>();

    for (const lang of languages) {
        const pages = pagesByLang.get(lang) ?? [];
        for (const page of pages) {
            const loc = joinSiteUrl(options.siteUrl, page.url);
            if (seenLocs.has(loc)) continue;
            seenLocs.add(loc);

            const parts: string[] = [`    <loc>${escapeXml(loc)}</loc>`];
            const lastmod = formatLastMod(page.lastModified);
            if (lastmod) {
                parts.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
            }
            if (options.defaultChangeFreq) {
                parts.push(
                    `    <changefreq>${options.defaultChangeFreq}</changefreq>`,
                );
            }
            if (options.defaultPriority !== undefined) {
                parts.push(
                    `    <priority>${formatPriority(options.defaultPriority)}</priority>`,
                );
            }

            if (isMultiLang) {
                const alts = slugAlternates.get(page.slugs.join("/")) ?? [];
                if (alts.length > 1) {
                    for (const alt of alts) {
                        parts.push(
                            `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.lang)}" href="${escapeXml(alt.href)}" />`,
                        );
                    }
                }
            }

            entries.push(`  <url>\n${parts.join("\n")}\n  </url>`);
        }
    }

    for (const extra of options.extraUrls ?? []) {
        const loc = joinSiteUrl(options.siteUrl, extra.url);
        if (seenLocs.has(loc)) continue;
        seenLocs.add(loc);

        const parts: string[] = [`    <loc>${escapeXml(loc)}</loc>`];
        const lastmod = formatLastMod(extra.lastModified);
        if (lastmod) {
            parts.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
        }
        const changeFreq = extra.changeFreq ?? options.defaultChangeFreq;
        if (changeFreq) {
            parts.push(`    <changefreq>${changeFreq}</changefreq>`);
        }
        const priority = extra.priority ?? options.defaultPriority;
        if (priority !== undefined) {
            parts.push(`    <priority>${formatPriority(priority)}</priority>`);
        }

        entries.push(`  <url>\n${parts.join("\n")}\n  </url>`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${xmlns}>\n${entries.join("\n")}\n</urlset>\n`;
}

export function createSitemapHandler<TModule>(
    source: DocsSource<TModule>,
    options: SitemapOptions,
): (request: Request) => Response {
    return () => {
        const xml = buildSitemapXml(source, options);
        return new Response(xml, {
            status: 200,
            headers: {
                "content-type": "application/xml; charset=utf-8",
                "cache-control": "public, max-age=300",
            },
        });
    };
}
