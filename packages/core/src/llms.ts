import { flattenTree, normalizeUrl } from "./nav.js";
import type { DocsPage, DocsSource, LlmsOptions } from "./types.js";

function withSiteUrl(url: string, siteUrl?: string): string {
    if (!siteUrl) return url;
    const trimmed = siteUrl.replace(/\/+$/, "");
    return `${trimmed}${url.startsWith("/") ? url : `/${url}`}`;
}

function toMarkdownUrl(url: string, ext: string): string {
    const clean = normalizeUrl(url);
    if (clean === "/") return `/index${ext}`;
    return `${clean}${ext}`;
}

function getOrderedPages<TModule>(
    source: DocsSource<TModule>,
    locale?: string,
): readonly DocsPage<TModule>[] {
    const tree = source.getPageTree(locale);
    const treeUrls = flattenTree(tree).map((item) => normalizeUrl(item.url));
    const pagesByUrl = new Map<string, DocsPage<TModule>>();
    for (const page of source.getPages(locale)) {
        pagesByUrl.set(normalizeUrl(page.url), page);
    }

    const ordered: DocsPage<TModule>[] = [];
    for (const url of treeUrls) {
        const page = pagesByUrl.get(url);
        if (page) ordered.push(page);
    }
    return ordered;
}

export function buildLlmsTxt<TModule>(
    source: DocsSource<TModule>,
    options: LlmsOptions = {},
): string {
    const ext = options.markdownExtension ?? ".md";
    const pages = getOrderedPages(source, options.locale);
    const title =
        options.title ?? source.getPageTree(options.locale).name ?? "Docs";

    const lines: string[] = [`# ${title}`, ""];
    if (options.description) {
        lines.push(`> ${options.description}`, "");
    }

    lines.push("## Documentation", "");
    for (const page of pages) {
        const mdUrl = withSiteUrl(
            toMarkdownUrl(page.url, ext),
            options.siteUrl,
        );
        const desc = page.data.description ? `: ${page.data.description}` : "";
        lines.push(`- [${page.data.title}](${mdUrl})${desc}`);
    }
    lines.push("");
    return lines.join("\n");
}

export function buildLlmsFullTxt<TModule>(
    source: DocsSource<TModule>,
    options: LlmsOptions = {},
): string {
    const pages = getOrderedPages(source, options.locale);
    const sections: string[] = [];

    for (const page of pages) {
        const header = `# ${page.data.title}\nURL: ${withSiteUrl(page.url, options.siteUrl)}`;
        const body =
            page.markdown?.trim() ??
            (page.data.description ? page.data.description : "");
        sections.push(body ? `${header}\n\n${body}` : header);
    }

    return `${sections.join("\n\n---\n\n")}\n`;
}

export function createLlmsHandler<TModule>(
    source: DocsSource<TModule>,
    options: LlmsOptions = {},
): (request: Request) => Response {
    return (request: Request) => {
        const url = new URL(request.url);
        const isFull = url.pathname.endsWith("llms-full.txt");
        const locale = url.searchParams.get("locale") ?? options.locale;
        const body = isFull
            ? buildLlmsFullTxt(source, { ...options, locale })
            : buildLlmsTxt(source, { ...options, locale });

        return new Response(body, {
            status: 200,
            headers: {
                "content-type": "text/plain; charset=utf-8",
                "cache-control": "public, max-age=300",
            },
        });
    };
}

export function createMarkdownPageHandler<TModule>(
    source: DocsSource<TModule>,
): (request: Request) => Response {
    return (request: Request) => {
        const url = new URL(request.url);
        let pathname = url.pathname.replace(/\.mdx?$/i, "");
        const base = normalizeUrl(source.baseUrl);
        if (pathname.startsWith(base)) {
            pathname = pathname.slice(base.length);
        }
        const slugs = pathname
            .split("/")
            .filter(Boolean)
            .filter((seg) => seg !== "index");
        const locale = url.searchParams.get("locale") ?? undefined;
        const page = source.getPage(slugs, locale);
        if (!page) {
            return new Response("Not Found", { status: 404 });
        }

        const content =
            page.markdown ??
            `# ${page.data.title}\n\n${page.data.description ?? ""}\n`;

        return new Response(content, {
            status: 200,
            headers: {
                "content-type": "text/markdown; charset=utf-8",
                "cache-control": "public, max-age=300",
            },
        });
    };
}
