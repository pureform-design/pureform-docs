import {
    createBuiltinSearchEngine,
    createDocsPageCache,
    createDocsSource,
} from "@pureform-docs/core";
import { PureformProvider } from "@pureform/solid-web";
import { createWebRegistry } from "@pureform/styling-web";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    createDocsApiHandlers,
    createDocsHeadTags,
    createDocsLlmsRouteHandlers,
    createDocsMarkdownRouteHandlers,
    createDocsMiddleware,
    createDocsSearchRouteHandlers,
    createSolidStartAdapter,
    DocsLayout,
    DocsPage,
    DocsProvider,
    resolveDocsRequest,
} from "./index.js";
import {
    createSolidRouterDocsPreload,
    resolveSolidRouterLinkPreload,
} from "./solid-router.js";

if (
    typeof Element !== "undefined" &&
    typeof Element.prototype.animate !== "function"
) {
    Element.prototype.animate = (() => ({
        cancel() {},
        finished: Promise.resolve(),
    })) as unknown as typeof Element.prototype.animate;
}

function createTestSource() {
    return createDocsSource({
        baseUrl: "/docs",
        pages: [
            {
                filePath: "index.mdx",
                frontmatter: {
                    title: "Introduction",
                    description: "Welcome to Solid Start docs",
                },
                toc: [],
                markdown: "# Introduction\n\nHello Solid Start.",
                load: async () => ({ default: () => null }),
            },
            {
                filePath: "guides/routing.mdx",
                frontmatter: {
                    title: "Routing",
                    description: "Plug any router",
                },
                toc: [],
                markdown: "# Routing\n\nRouter agnostic.",
                load: async () => ({ default: () => null }),
            },
        ],
        metas: [
            {
                filePath: "meta.json",
                data: { pages: ["index", "guides"] },
            },
        ],
    });
}

describe("@pureform-docs/solid-start", () => {
    afterEach(() => {
        cleanup();
    });

    it("adapts a custom router via createSolidStartAdapter", async () => {
        const source = createTestSource();
        const [pathname, setPathname] = createSignal("/docs");

        const adapter = createSolidStartAdapter({
            name: "custom-signal-router",
            usePathname: () => pathname,
            useNavigate: () => (url) => setPathname(url),
        });

        const stubSlots = () =>
            new Proxy(
                {},
                {
                    get: (_target, key) =>
                        typeof key === "symbol" ? undefined : { class: "" },
                },
            );
        const registry = createWebRegistry({
            appBar: stubSlots,
            button: stubSlots,
            card: stubSlots,
            dialog: stubSlots,
            iconButton: stubSlots,
            menu: stubSlots,
            nativeSelect: stubSlots,
            scrim: stubSlots,
            searchBar: stubSlots,
            separator: stubSlots,
            sideSheet: stubSlots,
            text: stubSlots,
            tree: stubSlots,
        });

        render(() => (
            <PureformProvider registry={registry}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Solid Start Docs">
                        <DocsPage title="Introduction">
                            <p>Hello</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const link = await screen.findByRole("treeitem", { name: "Routing" });
        fireEvent.click(link);
        await waitFor(() => {
            expect(pathname()).toBe("/docs/guides/routing");
        });
    });

    it("resolves docs requests and generates SSR head tags", () => {
        const source = createTestSource();
        const resolved = resolveDocsRequest(
            source,
            new Request("https://example.com/docs/guides/routing"),
        );

        expect(resolved.slugs).toEqual(["guides", "routing"]);
        expect(resolved.page?.data.title).toBe("Routing");

        const tags = createDocsHeadTags(resolved.page, {
            siteTitle: "Pureform Docs",
        });
        expect(tags[0]).toEqual({
            tag: "title",
            content: "Routing — Pureform Docs",
        });
        expect(
            tags.some(
                (t) =>
                    t.tag === "meta" &&
                    t.attrs?.name === "description" &&
                    t.attrs?.content === "Plug any router",
            ),
        ).toBe(true);
    });

    it("serves search, llms.txt, llms-full.txt, and .md via createDocsMiddleware", async () => {
        const source = createTestSource();
        const engine = createBuiltinSearchEngine();
        await engine.index([
            {
                id: "/docs/guides/routing",
                url: "/docs/guides/routing",
                title: "Routing",
                content: "Plug any router",
                headings: [],
            },
        ]);

        const middleware = createDocsMiddleware({
            source,
            searchEngine: engine,
        });

        const searchRes = await middleware({
            request: new Request("https://example.com/api/search?query=router"),
        });
        expect(searchRes?.status).toBe(200);
        const searchBody = (await searchRes?.json()) as Array<{ url: string }>;
        expect(searchBody[0]?.url).toBe("/docs/guides/routing");

        const llmsRes = await middleware({
            request: new Request("https://example.com/llms.txt"),
        });
        expect(llmsRes?.status).toBe(200);
        expect(await llmsRes?.text()).toContain("Introduction");

        const mdRes = await middleware({
            request: new Request("https://example.com/docs/guides/routing.md"),
        });
        expect(mdRes?.status).toBe(200);
        expect(await mdRes?.text()).toContain("Router agnostic.");

        const fallthrough = await middleware(
            { request: new Request("https://example.com/other-route") },
            () => new Response("app-route", { status: 200 }),
        );
        expect(await fallthrough?.text()).toBe("app-route");

        const postFallthrough = await middleware(
            {
                request: new Request("https://example.com/api/search", {
                    method: "POST",
                }),
            },
            () => new Response("post-route", { status: 200 }),
        );
        expect(await postFallthrough?.text()).toBe("post-route");
    });

    it("creates Solid Start route handlers for search, llms, and markdown", async () => {
        const source = createTestSource();
        const engine = createBuiltinSearchEngine();
        await engine.index([
            {
                id: "/docs/guides/routing",
                url: "/docs/guides/routing",
                title: "Routing",
                content: "Plug any router",
                headings: [],
            },
        ]);

        const searchHandlers = createDocsSearchRouteHandlers(engine);
        const searchRes = await searchHandlers.GET({
            request: new Request("https://example.com/api/search?query=router"),
        });
        expect(searchRes.status).toBe(200);
        const hits = (await searchRes.json()) as Array<{ url: string }>;
        expect(hits[0]?.url).toBe("/docs/guides/routing");

        const llmsHandlers = createDocsLlmsRouteHandlers(source, {
            title: "Pureform Docs",
        });
        const llmsRes = await llmsHandlers.GET({
            request: new Request("https://example.com/llms.txt"),
        });
        expect(llmsRes.status).toBe(200);
        expect(await llmsRes.text()).toContain("# Pureform Docs");

        const mdHandlers = createDocsMarkdownRouteHandlers(source);
        const mdRes = await mdHandlers.GET({
            request: new Request("https://example.com/docs/guides/routing.md"),
        });
        expect(mdRes.status).toBe(200);
        expect(await mdRes.text()).toContain("Router agnostic.");

        const combined = createDocsApiHandlers({
            source,
            searchEngine: engine,
        });
        expect(combined.search).toBeDefined();
        expect(combined.llms).toBeDefined();
        expect(combined.markdown).toBeDefined();
    });

    it("routes POST requests to optional aiHandler and mcpHandler in createDocsMiddleware", async () => {
        const source = createTestSource();
        const middleware = createDocsMiddleware({
            source,
            aiHandler: () => new Response("ai-ok", { status: 200 }),
            mcpHandler: () => new Response("mcp-ok", { status: 200 }),
        });

        const aiRes = await middleware({
            request: new Request("https://example.com/api/ai", {
                method: "POST",
                body: "{}",
            }),
        });
        expect(await aiRes?.text()).toBe("ai-ok");

        const mcpRes = await middleware({
            request: new Request("https://example.com/api/mcp", {
                method: "POST",
                body: "{}",
            }),
        });
        expect(await mcpRes?.text()).toBe("mcp-ok");
    });

    it("maps DocsLinkPrefetch values to @solidjs/router v2 preload attributes", () => {
        expect(resolveSolidRouterLinkPreload(undefined)).toBeUndefined();
        expect(resolveSolidRouterLinkPreload(undefined, "viewport")).toBe(
            "viewport",
        );
        expect(resolveSolidRouterLinkPreload(false, "intent")).toBe("false");
        expect(resolveSolidRouterLinkPreload(true)).toBe("intent");
        expect(resolveSolidRouterLinkPreload("intent")).toBe("intent");
        expect(resolveSolidRouterLinkPreload("viewport")).toBe("viewport");
        expect(resolveSolidRouterLinkPreload("render")).toBe("eager");
    });

    it("warms DocsPageCache and resolves route data via createSolidRouterDocsPreload", async () => {
        const mod = { default: () => null };
        const load = vi.fn<() => Promise<unknown>>(async () => mod);
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "guides/routing.mdx",
                    frontmatter: { title: "Routing" },
                    toc: [],
                    markdown: "# Routing",
                    load,
                },
            ],
        });
        const cache = createDocsPageCache(source);
        const preload = createSolidRouterDocsPreload(source, { cache });

        const data = preload({
            params: { slug: "guides/routing" },
            location: {
                pathname: "/docs/guides/routing",
                search: "",
                hash: "",
                query: {},
                state: null,
                key: "1",
            },
            intent: "preload",
        });

        expect(data?.page.data.title).toBe("Routing");
        expect(data?.slugs).toEqual(["guides", "routing"]);
        expect(load).toHaveBeenCalledTimes(1);

        await Promise.resolve();
        expect(cache.get(["guides", "routing"])).toBe(mod);

        const byPathname = preload({
            params: {},
            location: {
                pathname: "/docs/guides/routing",
                search: "",
                hash: "",
                query: {},
                state: null,
                key: "2",
            },
            intent: "navigate",
        });
        expect(byPathname?.url).toBe("/docs/guides/routing");
    });
});
