import {
    normalizeUrl,
    type DocsPage,
    type DocsSource,
    type SearchEngine,
} from "@pureform-docs/core";

import { createLazyDocsSearchIndex } from "./rag.js";

export interface DocsMcpHandlerOptions<TModule = unknown> {
    readonly source: DocsSource<TModule>;
    /** Optional pre-indexed `SearchEngine` (defaults to a lazily indexed built-in engine). */
    readonly searchEngine?: SearchEngine | undefined;
    /** Server name advertised in MCP `initialize` response (defaults to `"pureform-docs"`). */
    readonly name?: string | undefined;
    /** Server version advertised in MCP `initialize` response (defaults to `"0.1.0"`). */
    readonly version?: string | undefined;
}

interface JsonRpcRequest {
    readonly jsonrpc?: string;
    readonly id?: string | number | null;
    readonly method?: string;
    readonly params?: Record<string, unknown>;
}

const MCP_PROTOCOL_VERSION = "2025-03-26";

const MCP_TOOLS = [
    {
        name: "list_docs",
        description:
            "List available documentation pages with their titles, URLs, and descriptions.",
        inputSchema: {
            type: "object",
            properties: {
                locale: {
                    type: "string",
                    description: "Optional locale filter (e.g. 'en').",
                },
                version: {
                    type: "string",
                    description: "Optional version filter (e.g. 'v2').",
                },
            },
            additionalProperties: false,
        },
    },
    {
        name: "search_docs",
        description:
            "Search documentation pages by keyword or question and return matching snippets and URLs.",
        inputSchema: {
            type: "object",
            properties: {
                query: {
                    type: "string",
                    description: "Search query text.",
                },
                limit: {
                    type: "number",
                    description:
                        "Maximum number of results (default 5, max 20).",
                },
                locale: {
                    type: "string",
                    description: "Optional locale filter.",
                },
            },
            required: ["query"],
            additionalProperties: false,
        },
    },
    {
        name: "get_doc_page",
        description:
            "Fetch the full Markdown content and metadata of a single documentation page by URL or slug.",
        inputSchema: {
            type: "object",
            properties: {
                url: {
                    type: "string",
                    description:
                        "Page URL (e.g. '/docs/tutorials/getting-started') or relative slug (e.g. 'tutorials/getting-started').",
                },
                locale: {
                    type: "string",
                    description: "Optional locale filter.",
                },
            },
            required: ["url"],
            additionalProperties: false,
        },
    },
] as const;

function rpcResult(id: string | number | null, result: unknown) {
    return { jsonrpc: "2.0", id, result };
}

function rpcError(id: string | number | null, code: number, message: string) {
    return { jsonrpc: "2.0", id, error: { code, message } };
}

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
 * Create a standard Web `Request -> Response` Streamable HTTP MCP (JSON-RPC 2.0) server handler
 * exposing `list_docs`, `search_docs`, and `get_doc_page` tools.
 */
export function createDocsMcpHandler<TModule = unknown>(
    options: DocsMcpHandlerOptions<TModule>,
): (request: Request) => Promise<Response> {
    const serverName = options.name ?? "pureform-docs";
    const serverVersion = options.version ?? "0.1.0";
    const getEngine = createLazyDocsSearchIndex(
        options.source,
        options.searchEngine,
    );

    const handleSingle = async (
        rpc: JsonRpcRequest,
    ): Promise<Record<string, unknown> | null> => {
        const id = rpc.id ?? null;

        if (rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
            return rpcError(id, -32600, "Invalid Request");
        }

        if (rpc.method === "notifications/initialized") {
            return null;
        }

        if (rpc.method === "ping") {
            return rpcResult(id, {});
        }

        if (rpc.method === "initialize") {
            return rpcResult(id, {
                protocolVersion: MCP_PROTOCOL_VERSION,
                capabilities: {
                    tools: {},
                },
                serverInfo: {
                    name: serverName,
                    version: serverVersion,
                },
            });
        }

        if (rpc.method === "tools/list") {
            return rpcResult(id, { tools: MCP_TOOLS });
        }

        if (rpc.method === "tools/call") {
            const params = rpc.params ?? {};
            const toolName = params.name;
            const args =
                params.arguments && typeof params.arguments === "object"
                    ? (params.arguments as Record<string, unknown>)
                    : {};

            if (toolName === "list_docs") {
                const locale =
                    typeof args.locale === "string" ? args.locale : undefined;
                const version =
                    typeof args.version === "string" ? args.version : undefined;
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

                return rpcResult(id, {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(pages, null, 2),
                        },
                    ],
                });
            }

            if (toolName === "search_docs") {
                const query =
                    typeof args.query === "string" ? args.query.trim() : "";
                if (!query) {
                    return rpcError(
                        id,
                        -32602,
                        "Invalid params: 'query' must be a non-empty string.",
                    );
                }
                const limit =
                    typeof args.limit === "number" &&
                    Number.isFinite(args.limit)
                        ? Math.min(20, Math.max(1, Math.floor(args.limit)))
                        : 5;
                const locale =
                    typeof args.locale === "string" ? args.locale : undefined;

                const engine = await getEngine();
                const hits = await engine.search({ query, limit, locale });

                return rpcResult(id, {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(hits, null, 2),
                        },
                    ],
                });
            }

            if (toolName === "get_doc_page") {
                const url = typeof args.url === "string" ? args.url.trim() : "";
                if (!url) {
                    return rpcError(
                        id,
                        -32602,
                        "Invalid params: 'url' must be a non-empty string.",
                    );
                }
                const locale =
                    typeof args.locale === "string" ? args.locale : undefined;
                const page = resolveDocPage(options.source, url, locale);
                if (!page) {
                    return rpcResult(id, {
                        isError: true,
                        content: [
                            {
                                type: "text",
                                text: `Documentation page not found: ${url}`,
                            },
                        ],
                    });
                }

                const markdown =
                    page.markdown ??
                    `# ${page.data.title}\n\n${page.data.description ?? ""}\n`;

                return rpcResult(id, {
                    content: [
                        {
                            type: "text",
                            text: `# ${page.data.title}\nURL: ${page.url}\n\n${markdown}`,
                        },
                    ],
                });
            }

            return rpcError(
                id,
                -32602,
                `Unknown tool: ${typeof toolName === "string" ? toolName : ""}`,
            );
        }

        return rpcError(id, -32601, `Method not found: ${rpc.method}`);
    };

    return async (request: Request): Promise<Response> => {
        if (request.method !== "POST") {
            return new Response(
                JSON.stringify(
                    rpcError(null, -32600, "Method Not Allowed. Use POST."),
                ),
                {
                    status: 405,
                    headers: {
                        "content-type": "application/json; charset=utf-8",
                        allow: "POST",
                    },
                },
            );
        }

        let payload: unknown;
        try {
            payload = await request.json();
        } catch {
            return new Response(
                JSON.stringify(rpcError(null, -32700, "Parse error")),
                {
                    status: 400,
                    headers: {
                        "content-type": "application/json; charset=utf-8",
                    },
                },
            );
        }

        if (Array.isArray(payload)) {
            if (payload.length === 0) {
                return new Response(
                    JSON.stringify(rpcError(null, -32600, "Invalid Request")),
                    {
                        status: 400,
                        headers: {
                            "content-type": "application/json; charset=utf-8",
                        },
                    },
                );
            }
            const results = (
                await Promise.all(
                    payload.map((item) => handleSingle(item as JsonRpcRequest)),
                )
            ).filter((res): res is Record<string, unknown> => res !== null);

            if (results.length === 0) {
                return new Response(null, { status: 202 });
            }

            return new Response(JSON.stringify(results), {
                status: 200,
                headers: {
                    "content-type": "application/json; charset=utf-8",
                },
            });
        }

        const result = await handleSingle(payload as JsonRpcRequest);
        if (result === null) {
            return new Response(null, { status: 202 });
        }

        return new Response(JSON.stringify(result), {
            status: 200,
            headers: {
                "content-type": "application/json; charset=utf-8",
            },
        });
    };
}
