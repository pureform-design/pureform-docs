import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
    normalizeUrl,
    type DocsPage,
    type DocsSource,
    type SearchEngine,
} from "@pureform-docs/core";
import { z } from "zod";

import { createLazyDocsSearchIndex } from "./rag.js";

export interface DocsMcpHandlerOptions<TModule = unknown> {
    readonly source: DocsSource<TModule>;
    /** Optional pre-indexed `SearchEngine` (defaults to a lazily indexed built-in engine). */
    readonly searchEngine?: SearchEngine | undefined;
    /** Server name advertised in MCP `initialize` response (defaults to `"pureform-docs"`). */
    readonly name?: string | undefined;
    /** Server version advertised in MCP `initialize` response (defaults to `"0.1.0"`). */
    readonly version?: string | undefined;
    /** Return `application/json` responses instead of SSE streams (defaults to `true`). */
    readonly enableJsonResponse?: boolean | undefined;
}

const listDocsInputSchema = {
    locale: z
        .string()
        .optional()
        .describe("Optional locale filter (e.g. 'en')."),
    version: z
        .string()
        .optional()
        .describe("Optional version filter (e.g. 'v2')."),
};

const searchDocsInputSchema = {
    query: z.string().min(1).describe("Search query text."),
    limit: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe("Maximum number of results (default 5, max 20)."),
    locale: z.string().optional().describe("Optional locale filter."),
};

const getDocPageInputSchema = {
    url: z
        .string()
        .min(1)
        .describe(
            "Page URL (e.g. '/docs/tutorials/getting-started') or relative slug (e.g. 'tutorials/getting-started').",
        ),
    locale: z.string().optional().describe("Optional locale filter."),
};

function resolveDocPage<TModule>(
    source: DocsSource<TModule>,
    urlOrSlug: string,
    locale?: string,
): DocsPage<TModule> | undefined {
    const trimmed = urlOrSlug.trim().replace(/\.mdx?$/i, "");
    const cleanTarget = normalizeUrl(trimmed);
    const pages = source.getPages(locale);

    for (const page of pages) {
        if (normalizeUrl(page.url) === cleanTarget) {
            return page;
        }
    }

    const base = normalizeUrl(source.baseUrl);
    const rel = cleanTarget.startsWith(base)
        ? cleanTarget.slice(base.length)
        : cleanTarget;
    const slugs = rel.split("/").filter(Boolean);
    return source.getPage(slugs, locale);
}

/**
 * Create an official `@modelcontextprotocol/sdk` `McpServer` configured with
 * read-only `list_docs`, `search_docs`, and `get_doc_page` tools.
 */
export function createDocsMcpServer<TModule = unknown>(
    options: DocsMcpHandlerOptions<TModule>,
    getEngine = createLazyDocsSearchIndex(options.source, options.searchEngine),
): McpServer {
    const server = new McpServer({
        name: options.name ?? "pureform-docs",
        version: options.version ?? "0.1.0",
    });

    server.registerTool(
        "list_docs",
        {
            description:
                "List available documentation pages with their titles, URLs, and descriptions.",
            inputSchema: listDocsInputSchema,
            annotations: { readOnlyHint: true },
        },
        async ({ locale, version }) => {
            const pages = options.source
                .getPages(locale)
                .filter((p) => !version || p.version === version)
                .map((p) => ({
                    title: p.data.title,
                    url: p.url,
                    description: p.data.description,
                    locale: p.locale,
                    version: p.version,
                }));

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(pages, null, 2),
                    },
                ],
            };
        },
    );

    server.registerTool(
        "search_docs",
        {
            description:
                "Search documentation pages by keyword or question and return matching snippets and URLs.",
            inputSchema: searchDocsInputSchema,
            annotations: { readOnlyHint: true },
        },
        async ({ query, limit, locale }) => {
            const engine = await getEngine();
            const hits = await engine.search({
                query: query.trim(),
                limit: limit ?? 5,
                ...(locale ? { locale } : {}),
            });

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(hits, null, 2),
                    },
                ],
            };
        },
    );

    server.registerTool(
        "get_doc_page",
        {
            description:
                "Fetch the full Markdown content and metadata of a single documentation page by URL or slug.",
            inputSchema: getDocPageInputSchema,
            annotations: { readOnlyHint: true },
        },
        async ({ url, locale }) => {
            const trimmed = url.trim();
            const page = resolveDocPage(options.source, trimmed, locale);
            if (!page) {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text",
                            text: `Documentation page not found: ${trimmed}`,
                        },
                    ],
                };
            }

            const markdown =
                page.markdown ??
                `# ${page.data.title}\n\n${page.data.description ?? ""}\n`;

            return {
                content: [
                    {
                        type: "text",
                        text: `# ${page.data.title}\nURL: ${page.url}\n\n${markdown}`,
                    },
                ],
            };
        },
    );

    return server;
}

/**
 * Create a standard Web `Request -> Response` stateless Streamable HTTP MCP
 * server handler powered by `@modelcontextprotocol/sdk`.
 */
export function createDocsMcpHandler<TModule = unknown>(
    options: DocsMcpHandlerOptions<TModule>,
): (request: Request) => Promise<Response> {
    const getEngine = createLazyDocsSearchIndex(
        options.source,
        options.searchEngine,
    );
    const enableJsonResponse = options.enableJsonResponse ?? true;

    return async (request: Request): Promise<Response> => {
        const server = createDocsMcpServer(options, getEngine);
        const transport = new WebStandardStreamableHTTPServerTransport({
            enableJsonResponse,
        });

        await server.connect(transport);
        try {
            return await transport.handleRequest(request);
        } finally {
            await transport.close();
            await server.close();
        }
    };
}
