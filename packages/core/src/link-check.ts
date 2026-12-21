import { normalizeUrl } from "./nav.js";
import type { DocsPage, DocsSource } from "./types.js";

export type BrokenLinkReason = "missing-page" | "missing-anchor";

export interface BrokenLink {
    readonly filePath: string;
    readonly pageUrl: string;
    readonly href: string;
    readonly line: number;
    readonly reason: BrokenLinkReason;
}

export interface LinkCheckOptions {
    /**
     * How Vite handles broken links at build time:
     * - `"warn"` (default): emit a build warning
     * - `"error"`: fail the build
     * - `"ignore"`: skip link checking
     */
    readonly onBrokenLinks?: "warn" | "error" | "ignore" | undefined;
    /** URL prefixes or RegExps to skip during validation (e.g. `["/api/"]`). */
    readonly ignore?: readonly (string | RegExp)[] | undefined;
}

interface ExtractedLink {
    readonly href: string;
    readonly line: number;
}

const EXTERNAL_SCHEME_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const FENCE_RE = /^\s*(`{3,}|~{3,})/;
const INLINE_CODE_RE = /`[^`]*`/g;
const MARKDOWN_LINK_RE =
    /(?<!!)\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
const JSX_HREF_RE = /<(?:a|Link)\b[^>]*\bhref\s*=\s*(?:"([^"]+)"|'([^']+)')/g;

function extractLinksFromMarkdown(markdown: string): readonly ExtractedLink[] {
    const links: ExtractedLink[] = [];
    const lines = markdown.split(/\r?\n/);
    let inFence = false;

    for (let i = 0; i < lines.length; i++) {
        const rawLine = lines[i] ?? "";
        if (FENCE_RE.test(rawLine)) {
            inFence = !inFence;
            continue;
        }
        if (inFence) continue;

        const lineWithoutCode = rawLine.replace(INLINE_CODE_RE, (m) =>
            " ".repeat(m.length),
        );

        MARKDOWN_LINK_RE.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = MARKDOWN_LINK_RE.exec(lineWithoutCode)) !== null) {
            const href = match[1]?.trim();
            if (href) {
                links.push({ href, line: i + 1 });
            }
        }

        JSX_HREF_RE.lastIndex = 0;
        while ((match = JSX_HREF_RE.exec(lineWithoutCode)) !== null) {
            const href = (match[1] ?? match[2])?.trim();
            if (href) {
                links.push({ href, line: i + 1 });
            }
        }
    }

    return links;
}

function isIgnored(
    href: string,
    ignore: readonly (string | RegExp)[] | undefined,
): boolean {
    if (!ignore || ignore.length === 0) return false;
    return ignore.some((rule) =>
        typeof rule === "string" ? href.startsWith(rule) : rule.test(href),
    );
}

function stripQueryAndHash(href: string): {
    readonly path: string;
    readonly hash?: string | undefined;
} {
    const hashIdx = href.indexOf("#");
    const withoutHash = hashIdx === -1 ? href : href.slice(0, hashIdx);
    const rawHash = hashIdx === -1 ? undefined : href.slice(hashIdx + 1);
    const queryIdx = withoutHash.indexOf("?");
    const path = queryIdx === -1 ? withoutHash : withoutHash.slice(0, queryIdx);
    return {
        path,
        ...(rawHash !== undefined && rawHash.length > 0
            ? { hash: rawHash }
            : {}),
    };
}

function isIndexFilePath(filePath: string): boolean {
    const base = filePath.slice(filePath.lastIndexOf("/") + 1);
    return /^index\.(mdx?|md)$/i.test(base);
}

function resolveRelativePath(
    currentUrl: string,
    filePath: string,
    rawRelativePath: string,
): string {
    const cleaned = rawRelativePath
        .replace(/\.(mdx?|md)$/i, "")
        .replace(/(?:^|\/)index$/i, "");

    const baseDir = isIndexFilePath(filePath)
        ? currentUrl.endsWith("/")
            ? currentUrl
            : `${currentUrl}/`
        : currentUrl.slice(0, currentUrl.lastIndexOf("/") + 1) || "/";

    const resolved = new URL(cleaned || ".", `https://docs.local${baseDir}`);
    return normalizeUrl(resolved.pathname);
}

function safeDecodeHash(hash: string): string {
    try {
        return decodeURIComponent(hash);
    } catch {
        return hash;
    }
}

/**
 * Validates internal links and `#heading` anchors across all pages in a `DocsSource`.
 * Checks relative links (`./foo`, `../bar`, `page.mdx`), same-page `#anchors`, and
 * root-relative links pointing into `source.baseUrl` (or matching any page URL).
 */
export function checkDocsLinks<TModule = unknown>(
    source: DocsSource<TModule>,
    options: LinkCheckOptions = {},
): readonly BrokenLink[] {
    if (options.onBrokenLinks === "ignore") {
        return [];
    }

    const languages = source.getLanguages();
    const allPages: DocsPage<TModule>[] =
        languages.length > 0
            ? languages.flatMap((lang) => [...source.getPages(lang)])
            : [...source.getPages()];

    const pageByUrl = new Map<string, DocsPage<TModule>>();
    const tocIdsByUrl = new Map<string, ReadonlySet<string>>();

    for (const page of allPages) {
        const normalized = normalizeUrl(page.url);
        pageByUrl.set(normalized, page);
        tocIdsByUrl.set(normalized, new Set(page.toc.map((entry) => entry.id)));
    }

    const normalizedBase = normalizeUrl(source.baseUrl);
    const broken: BrokenLink[] = [];

    for (const page of allPages) {
        if (!page.markdown) continue;
        const pageUrl = normalizeUrl(page.url);
        const links = extractLinksFromMarkdown(page.markdown);

        for (const { href, line } of links) {
            if (!href || EXTERNAL_SCHEME_RE.test(href)) continue;
            if (isIgnored(href, options.ignore)) continue;

            const { path, hash } = stripQueryAndHash(href);

            let targetUrl: string;
            if (!path) {
                // Same-page `#anchor` link
                targetUrl = pageUrl;
            } else if (path.startsWith("/")) {
                const normalizedTarget = normalizeUrl(
                    path.replace(/\.(mdx?|md)$/i, ""),
                );
                // Only validate root-relative links that target docs pages under baseUrl
                const isInsideDocs =
                    normalizedBase === "/" ||
                    normalizedTarget === normalizedBase ||
                    normalizedTarget.startsWith(`${normalizedBase}/`) ||
                    pageByUrl.has(normalizedTarget);
                if (!isInsideDocs) continue;
                targetUrl = normalizedTarget;
            } else {
                targetUrl = resolveRelativePath(pageUrl, page.filePath, path);
            }

            const targetPage = pageByUrl.get(targetUrl);
            if (!targetPage) {
                broken.push({
                    filePath: page.filePath,
                    pageUrl,
                    href,
                    line,
                    reason: "missing-page",
                });
                continue;
            }

            if (hash) {
                const decoded = safeDecodeHash(hash);
                const anchors = tocIdsByUrl.get(targetUrl);
                if (anchors && !anchors.has(hash) && !anchors.has(decoded)) {
                    broken.push({
                        filePath: page.filePath,
                        pageUrl,
                        href,
                        line,
                        reason: "missing-anchor",
                    });
                }
            }
        }
    }

    return broken;
}

/** Formats broken links into a concise multi-line report for build logs/errors. */
export function formatBrokenLinks(broken: readonly BrokenLink[]): string {
    const header = `Found ${broken.length} broken internal ${broken.length === 1 ? "link" : "links"}:`;
    const lines = broken.map((item) => {
        const kind =
            item.reason === "missing-page"
                ? "missing page"
                : "missing heading anchor";
        return `  - ${item.filePath}:${item.line} -> ${item.href} (${kind})`;
    });
    return [header, ...lines].join("\n");
}
