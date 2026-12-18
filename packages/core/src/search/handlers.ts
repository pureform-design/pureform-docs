import type {
    DocsPage,
    SearchClient,
    SearchDocument,
    SearchEngine,
    SearchHit,
    SearchQuery,
} from "../types.js";

export function stripMarkdown(markdown: string): string {
    return markdown
        .replace(/^---[\s\S]*?---\n?/, "")
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/[*_~>]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export function extractSearchDocument<TModule>(
    page: DocsPage<TModule>,
    options: { readonly tag?: string | undefined } = {},
): SearchDocument {
    return {
        id: page.locale ? `${page.locale}:${page.url}` : page.url,
        url: page.url,
        title: page.data.title,
        ...(page.data.description !== undefined
            ? { description: page.data.description }
            : {}),
        ...(page.locale !== undefined ? { locale: page.locale } : {}),
        ...(options.tag !== undefined ? { tag: options.tag } : {}),
        headings: page.toc.map((entry) => ({
            id: entry.id,
            content: entry.title,
        })),
        content: page.markdown ? stripMarkdown(page.markdown) : "",
    };
}

export function createServerSearchHandler<TSerialized>(
    engine: SearchEngine<TSerialized>,
): (request: Request) => Promise<Response> {
    return async (request: Request) => {
        const url = new URL(request.url);
        const query = url.searchParams.get("query") ?? "";
        const locale = url.searchParams.get("locale") ?? undefined;
        const tag = url.searchParams.get("tag") ?? undefined;
        const limitParam = url.searchParams.get("limit");
        const parsedLimit = limitParam
            ? Number.parseInt(limitParam, 10)
            : undefined;
        const limit =
            parsedLimit !== undefined &&
            Number.isFinite(parsedLimit) &&
            parsedLimit > 0
                ? parsedLimit
                : undefined;

        const hits = await engine.search({
            query,
            ...(locale !== undefined ? { locale } : {}),
            ...(tag !== undefined ? { tag } : {}),
            ...(limit !== undefined ? { limit } : {}),
        });

        return new Response(JSON.stringify(hits), {
            status: 200,
            headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "public, max-age=60",
            },
        });
    };
}

export function createStaticSearchClient<TSerialized>(
    loadIndex: () => Promise<TSerialized> | TSerialized,
    engine: SearchEngine<TSerialized>,
): SearchClient {
    let initialized: Promise<void> | undefined;

    const ensureReady = () => {
        if (!initialized) {
            initialized = Promise.resolve(loadIndex()).then((data) =>
                engine.deserialize(data),
            );
        }
        return initialized;
    };

    return {
        async search(query: SearchQuery): Promise<readonly SearchHit[]> {
            await ensureReady();
            return engine.search(query);
        },
    };
}

export function createRemoteSearchClient(
    endpoint = "/api/search",
): SearchClient {
    return {
        async search(query: SearchQuery): Promise<readonly SearchHit[]> {
            if (!query.query.trim()) return [];
            const params = new URLSearchParams({ query: query.query });
            if (query.locale) params.set("locale", query.locale);
            if (query.tag) params.set("tag", query.tag);
            if (query.limit !== undefined) {
                params.set("limit", String(query.limit));
            }
            const response = await fetch(`${endpoint}?${params.toString()}`);
            if (!response.ok) {
                throw new Error(
                    `Search request failed with status ${response.status}`,
                );
            }
            return (await response.json()) as readonly SearchHit[];
        },
    };
}
