import {
    createBuiltinSearchEngine,
    createDocsSource,
    createStaticSearchClient,
    extractSearchDocument,
    type AskAiClient,
    type PageTreeRoot,
} from "@pureform-docs/core";
import { useMDXComponents } from "@pureform-mdx/solid-web";
import { PureformProvider } from "@pureform/solid-web";
import { createWebRegistry } from "@pureform/styling-web";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(cleanup);

import {
    AskAiSheet,
    Breadcrumbs,
    BreadcrumbsItem,
    CodeCite,
    CodeTabs,
    createMemoryAdapter,
    DocsFooter,
    DocsFooterCard,
    DocsLayout,
    DocsLayoutBrand,
    DocsLayoutHeader,
    DocsLayoutMain,
    DocsLayoutSidebar,
    DocsPage,
    DocsPageHeader,
    DocsPageProse,
    DocsPageSkeleton,
    DocsProvider,
    LlmOnly,
    MarkdownContent,
    SearchDialog,
    SearchDialogActionItem,
    SearchDialogHitItem,
    Sidebar,
    SidebarNav,
    Toc,
    TocHeader,
    TypeTable,
    useDocsContext,
} from "./index.js";

const noopLoad = async () => ({ default: () => null });

if (
    typeof Element !== "undefined" &&
    typeof Element.prototype.animate !== "function"
) {
    Element.prototype.animate = (() => ({
        cancel() {},
        finished: Promise.resolve(),
    })) as unknown as typeof Element.prototype.animate;
}
if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}

const stubSlots = () =>
    new Proxy(
        {},
        {
            get: (_target, key) =>
                typeof key === "symbol" ? undefined : { class: "" },
        },
    );

function createTestRegistry(
    extra: Record<string, () => Record<string, { class: string }>> = {},
) {
    return createWebRegistry({
        appBar: stubSlots,
        button: stubSlots,
        card: stubSlots,
        dialog: stubSlots,
        iconButton: stubSlots,
        linearProgress: stubSlots,
        menu: stubSlots,
        nativeSelect: stubSlots,
        plainTextarea: stubSlots,
        select: stubSlots,
        dataTable: stubSlots,
        badge: stubSlots,
        scrim: stubSlots,
        searchBar: stubSlots,
        separator: stubSlots,
        sideSheet: stubSlots,
        skeleton: stubSlots,
        table: stubSlots,
        tabs: stubSlots,
        text: stubSlots,
        textArea: stubSlots,
        tree: stubSlots,
        ...extra,
    });
}

function makeFixture() {
    const source = createDocsSource({
        baseUrl: "/docs",
        pages: [
            {
                filePath: "index.mdx",
                frontmatter: {
                    title: "Introduction",
                    description: "Welcome to pureform-docs",
                },
                toc: [{ id: "overview", title: "Overview", depth: 2 }],
                markdown: "# Introduction\n\nWelcome.",
                load: noopLoad,
            },
            {
                filePath: "guides/routing.mdx",
                frontmatter: {
                    title: "Routing",
                    description: "Configure routing adapters",
                },
                toc: [{ id: "adapters", title: "Router Adapters", depth: 2 }],
                markdown: "# Routing\n\nSolid Start and TanStack Start.",
                load: noopLoad,
            },
        ],
        metas: [
            {
                filePath: "meta.json",
                data: {
                    title: "Pureform Docs",
                    pages: ["index", "---Guides---", "guides"],
                },
            },
            {
                filePath: "guides/meta.json",
                data: {
                    title: "Guides",
                    pages: ["routing"],
                },
            },
        ],
    });

    const engine = createBuiltinSearchEngine();
    void engine.index(source.getPages().map((p) => extractSearchDocument(p)));
    const searchClient = createStaticSearchClient(
        () => engine.serialize(),
        createBuiltinSearchEngine(),
    );

    return { source, searchClient };
}

describe("@pureform-docs/solid-web", () => {
    it("renders DocsLayout, Sidebar, Breadcrumbs, DocsPage, Toc, and DocsFooter", () => {
        const { source, searchClient } = makeFixture();
        const adapter = createMemoryAdapter("/docs/guides/routing");
        const page = source.getPage(["guides", "routing"])!;

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    searchClient={searchClient}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage
                            title={page.data.title}
                            description={page.data.description}
                            toc={page.toc}
                        >
                            <p>Page body content</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(
            screen.getByRole("link", { name: "Pureform Docs" }),
        ).toBeTruthy();
        expect(screen.getByText("Page body content")).toBeTruthy();
        expect(screen.getAllByText("On this page").length).toBeGreaterThan(0);
        expect(screen.getAllByText("Router Adapters").length).toBeGreaterThan(
            0,
        );
        expect(screen.getByText("Previous")).toBeTruthy();
    });

    it("opens SearchDialog, queries SearchClient, and navigates on selection", async () => {
        const { source, searchClient } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    searchClient={searchClient}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        fireEvent.click(screen.getByText("Search ⌘K"));
        const input = await screen.findByPlaceholderText(
            "Search docs or run a command…",
        );
        fireEvent.input(input, { target: { value: "routing" } });

        await waitFor(() => {
            expect(
                screen.getByRole("button", { name: /Routing/i }),
            ).toBeTruthy();
        });

        fireEvent.click(screen.getByRole("button", { name: /Routing/i }));
        await waitFor(() => {
            expect(adapter.usePathname()()).toBe("/docs/guides/routing");
        });
    });

    it("applies custom component classes from PureformProvider registry", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const registry = createTestRegistry({
            docsLayout: () => ({
                root: { class: "pf-custom-layout" },
                header: { class: "pf-custom-header" },
                headerBrand: { class: "" },
                headerTitle: { class: "" },
                headerActions: { class: "" },
                menuTrigger: { class: "" },
                searchTrigger: { class: "" },
                searchIconTrigger: { class: "" },
                aiTrigger: { class: "" },
                aiIconTrigger: { class: "" },
                body: { class: "" },
                main: { class: "" },
            }),
            docsControl: () => ({
                root: { class: "pf-custom-control" },
            }),
        });

        const { container } = render(() => (
            <PureformProvider registry={registry}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(container.querySelector(".pf-custom-layout")).toBeTruthy();
        expect(container.querySelector(".pf-custom-header")).toBeTruthy();
        expect(container.querySelector(".pf-custom-control")).toBeTruthy();
        expect(container.innerHTML).not.toContain("[object Object]");
    });

    it("applies .dark, .light, and system preferences from ThemeToggle menu", async () => {
        document.documentElement.classList.remove("dark", "light");
        window.localStorage.removeItem("pureform-docs-theme");
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const trigger = screen.getByRole("button", {
            name: /Theme: (System|Light|Dark)/i,
        });
        const selectItem = async (label: string) => {
            fireEvent.click(trigger);
            const item = await screen.findByRole("menuitem", { name: label });
            fireEvent.pointerMove(item);
            fireEvent.pointerUp(item);
            fireEvent.click(item);
        };

        await selectItem("Dark");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        expect(document.documentElement.classList.contains("light")).toBe(
            false,
        );
        expect(window.localStorage.getItem("pureform-docs-theme")).toBe("dark");

        await selectItem("Light");
        expect(document.documentElement.classList.contains("light")).toBe(true);
        expect(document.documentElement.classList.contains("dark")).toBe(false);
        expect(window.localStorage.getItem("pureform-docs-theme")).toBe(
            "light",
        );

        await selectItem("System");
        expect(document.documentElement.classList.contains("light")).toBe(
            false,
        );
        expect(document.documentElement.classList.contains("dark")).toBe(false);
        expect(window.localStorage.getItem("pureform-docs-theme")).toBeNull();
    });

    it("renders PageTree with Pureform Tree links and opens SideSheet on start side", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        let capturedSide: string | undefined;
        const registry = createTestRegistry({
            sideSheet: ((selection?: { readonly side?: string }) => {
                capturedSide = selection?.side;
                return stubSlots();
            }) as unknown as () => Record<string, { class: string }>,
        });

        render(() => (
            <PureformProvider registry={registry}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const routingItem = screen.getByRole("treeitem", { name: "Routing" });
        expect(routingItem.tagName).toBe("A");
        expect(routingItem.getAttribute("href")).toBe("/docs/guides/routing");
        fireEvent.click(routingItem);
        await waitFor(() => {
            expect(adapter.usePathname()()).toBe("/docs/guides/routing");
        });

        const menuButton = screen.getByRole("button", {
            name: "Toggle navigation menu",
        });
        expect(menuButton.closest("[data-pf-part='leading']")).toBeTruthy();
        fireEvent.click(menuButton);
        await waitFor(() => {
            expect(capturedSide).toBe("start");
        });
    });

    it("routes internal MDX links through adapter.Link and toggles indexed folders via indicator without navigating", async () => {
        const adapter = createMemoryAdapter("/docs");
        const indexedTree: PageTreeRoot = {
            name: "Docs",
            children: [
                {
                    type: "folder",
                    name: "Tutorials",
                    defaultOpen: false,
                    index: {
                        type: "page",
                        name: "Tutorials",
                        url: "/docs/tutorials",
                    },
                    children: [
                        {
                            type: "page",
                            name: "Getting Started",
                            url: "/docs/tutorials/getting-started",
                        },
                    ],
                },
            ],
        };

        const MdxLinkProbe = () => {
            const components = useMDXComponents();
            const Anchor = components.a as (props: {
                href: string;
                children: string;
            }) => unknown;
            return Anchor({
                href: "/docs/tutorials/getting-started",
                children: "Start tutorial",
            }) as never;
        };

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={indexedTree}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <MdxLinkProbe />
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const tutorialsBranch = screen.getByRole("treeitem", {
            name: /Tutorials/i,
        });
        expect(tutorialsBranch.getAttribute("aria-expanded")).toBe("false");

        const indicator = tutorialsBranch.querySelector(
            "[data-part='branch-indicator']",
        );
        expect(indicator).toBeTruthy();
        fireEvent.click(indicator!);
        await waitFor(() => {
            expect(tutorialsBranch.getAttribute("aria-expanded")).toBe("true");
            expect(adapter.usePathname()()).toBe("/docs");
        });

        const branchControl = tutorialsBranch.querySelector(
            "[data-part='branch-control']",
        );
        fireEvent.click(branchControl!);
        await waitFor(() => {
            expect(adapter.usePathname()()).toBe("/docs/tutorials");
            expect(tutorialsBranch.getAttribute("aria-expanded")).toBe("true");
            expect(
                screen.queryByRole("navigation", { name: "Breadcrumb" }),
            ).toBeNull();
        });

        fireEvent.click(screen.getByRole("link", { name: "Start tutorial" }));
        await waitFor(() => {
            expect(adapter.usePathname()()).toBe(
                "/docs/tutorials/getting-started",
            );
            expect(
                screen.getByRole("navigation", { name: "Breadcrumb" }),
            ).toBeTruthy();
        });
    });

    it("renders Toc reading progress bar, floating trigger, and opens right-side SideSheet on end side", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const capturedSides: (string | undefined)[] = [];
        const registry = createTestRegistry({
            sideSheet: ((selection?: { readonly side?: string }) => {
                capturedSides.push(selection?.side);
                return stubSlots();
            }) as unknown as () => Record<string, { class: string }>,
        });

        render(() => (
            <PureformProvider registry={registry}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage
                            title="Introduction"
                            toc={[
                                { id: "install", title: "Install", depth: 2 },
                                { id: "usage", title: "Usage", depth: 2 },
                            ]}
                        >
                            <h2 id="install">Install</h2>
                            <h2 id="usage">Usage</h2>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const progressbars = screen.getAllByRole("progressbar", {
            name: "Reading progress",
        });
        expect(progressbars.length).toBeGreaterThanOrEqual(1);
        expect(progressbars[0]?.getAttribute("aria-valuenow")).toBe("0");
        expect(screen.getAllByText("0%").length).toBeGreaterThanOrEqual(2);

        const tocFab = screen.getByRole("button", {
            name: "Open table of contents",
        });
        expect(tocFab.getAttribute("aria-expanded")).toBe("false");
        fireEvent.click(tocFab);
        await waitFor(() => {
            expect(tocFab.getAttribute("aria-expanded")).toBe("true");
            expect(capturedSides).toContain("end");
        });
    });

    it("renders readingTime, editSource, and lastModified metadata", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage
                            title="Introduction"
                            readingTime={{ minutes: 4, words: 820 }}
                            editSource={{
                                url: "https://gitlab.com/pureform-design/pureform-docs/-/edit/main/docs/index.mdx",
                                label: "Edit on GitLab",
                                provider: "gitlab",
                            }}
                            lastModified="2026-04-10T12:00:00Z"
                        >
                            <p>Intro</p>
                            <LlmOnly>
                                <p>Hidden LLM note</p>
                            </LlmOnly>
                            <CodeCite
                                path="packages/core/src/source.ts"
                                lines="10-20"
                                symbol="createDocsSource"
                                note="Hidden citation"
                            />
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(screen.getByText("4 min read")).toBeTruthy();
        expect(screen.queryByText("Hidden LLM note")).toBeNull();
        expect(screen.queryByText("Hidden citation")).toBeNull();
        const editLink = screen.getByRole("link", { name: /Edit on GitLab/i });
        expect(editLink.getAttribute("href")).toBe(
            "https://gitlab.com/pureform-design/pureform-docs/-/edit/main/docs/index.mdx",
        );
        expect(screen.getByText(/Last updated/i)).toBeTruthy();
    });

    it("syncs CodeTabs across instances sharing a groupId and persists selection", async () => {
        window.localStorage.clear();
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const items = [
            { value: "npm", label: "npm", content: <code>npm i</code> },
            { value: "bun", label: "bun", content: <code>bun add</code> },
        ];

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <CodeTabs groupId="pkg" items={items} />
                    <CodeTabs groupId="pkg" items={items} />
                </DocsProvider>
            </PureformProvider>
        ));

        const bunTabs = screen.getAllByRole("tab", { name: "bun" });
        expect(bunTabs).toHaveLength(2);
        expect(bunTabs[0]?.getAttribute("aria-selected")).toBe("false");
        expect(bunTabs[1]?.getAttribute("aria-selected")).toBe("false");

        fireEvent.click(bunTabs[0]!);
        await waitFor(() => {
            expect(bunTabs[0]?.getAttribute("aria-selected")).toBe("true");
            expect(bunTabs[1]?.getAttribute("aria-selected")).toBe("true");
        });
        expect(window.localStorage.getItem("pureform-docs:tab:pkg")).toBe(
            "bun",
        );
    });

    it("does not re-evaluate inline JSX items getter outside PureformProvider when switching synced CodeTabs", async () => {
        window.localStorage.clear();
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        let getterCalls = 0;

        const itemsProp = () => {
            getterCalls += 1;
            return [
                {
                    value: "bun",
                    label: "Bun",
                    content: <TypeTable type={{ a: { type: "string" } }} />,
                },
                {
                    value: "pnpm",
                    label: "pnpm",
                    content: <TypeTable type={{ b: { type: "number" } }} />,
                },
            ];
        };

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <CodeTabs groupId="pkg-jsx" items={itemsProp()} />
                </DocsProvider>
            </PureformProvider>
        ));

        expect(getterCalls).toBe(1);
        fireEvent.click(screen.getByRole("tab", { name: "pnpm" }));
        await waitFor(() => {
            expect(
                screen
                    .getByRole("tab", { name: "pnpm" })
                    .getAttribute("aria-selected"),
            ).toBe("true");
        });
        expect(getterCalls).toBe(1);
    });

    it("submits PageFeedback vote and optional message from DocsPage", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const onFeedback = vi.fn<(payload: unknown) => void>();

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout title="Pureform Docs">
                        <DocsPage
                            title="Introduction"
                            url="/docs"
                            onFeedback={onFeedback}
                        >
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        fireEvent.click(screen.getByRole("button", { name: "Yes" }));
        const textarea = await screen.findByLabelText("Additional feedback");
        fireEvent.input(textarea, { target: { value: "Helpful!" } });
        fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));

        await waitFor(() => {
            expect(onFeedback).toHaveBeenCalledWith({
                url: "/docs",
                helpful: true,
                comment: "Helpful!",
            });
        });
        expect(
            await screen.findByText("Thanks for your feedback!"),
        ).toBeTruthy();

        const nextLink = screen.getByRole("link", { name: /Next/i });
        fireEvent.click(nextLink);

        await waitFor(() => {
            expect(screen.queryByText("Thanks for your feedback!")).toBeNull();
            expect(screen.getByText("Was this page helpful?")).toBeTruthy();
        });
    });

    it("runs custom command palette actions inside SearchDialog", async () => {
        const { source, searchClient } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const onCustomAction = vi.fn<() => void>();

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    searchClient={searchClient}
                >
                    <DocsLayout
                        title="Pureform Docs"
                        commandActions={[
                            {
                                id: "open-github",
                                title: "Open GitHub repository",
                                keywords: ["repo", "source"],
                                onSelect: onCustomAction,
                            },
                        ]}
                    >
                        <DocsPage title="Introduction">
                            <p>Intro</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        fireEvent.click(screen.getByText("Search ⌘K"));
        const input = await screen.findByPlaceholderText(
            "Search docs or run a command…",
        );
        fireEvent.input(input, { target: { value: "github" } });

        const actionBtn = await screen.findByRole("button", {
            name: /Open GitHub repository/i,
        });
        fireEvent.click(actionBtn);

        await waitFor(() => {
            expect(onCustomAction).toHaveBeenCalledTimes(1);
        });
    });

    it("renders VersionSelect and switches version URL when changed", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs/guides/routing");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    baseUrl="/docs"
                    versions={{
                        versions: [
                            { id: "v2", label: "v2.0" },
                            { id: "v1", label: "v1.x", deprecated: true },
                        ],
                        defaultVersion: "v2",
                    }}
                    version="v2"
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Routing">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const select = screen.getByLabelText(
            "Select documentation version",
        ) as HTMLSelectElement;
        expect(select.value).toBe("v2");
        expect(
            screen.getByRole("option", { name: "v1.x (deprecated)" }),
        ).toBeTruthy();

        fireEvent.change(select, { target: { value: "v1" } });
        await waitFor(() => {
            expect(adapter.usePathname()()).toBe("/docs/v1/guides/routing");
        });
    });

    it("renders PageLlmActions on DocsPage, copies markdown, and opens configurable Open menu", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs/guides/routing");
        const writeText = vi.fn<(text: string) => Promise<void>>(() =>
            Promise.resolve(),
        );
        const openSpy = vi.fn<typeof window.open>(() => null);
        const originalOpen = window.open;
        Object.defineProperty(window, "open", {
            value: openSpy,
            writable: true,
            configurable: true,
        });
        const customSelect = vi.fn<() => void>();
        Object.defineProperty(navigator, "clipboard", {
            value: { writeText },
            configurable: true,
        });

        try {
            render(() => (
                <PureformProvider registry={createTestRegistry()}>
                    <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                        <DocsPage
                            title="Routing"
                            url="/docs/guides/routing"
                            editSource="https://github.com/org/repo/blob/main/docs/guides/routing.mdx"
                            llmActions={{
                                markdown: "# Routing\n\nBody text.",
                                siteUrl: "https://docs.example.com",
                                items: [
                                    {
                                        id: "custom-action",
                                        label: "Custom AI Action",
                                        external: false,
                                        onSelect: customSelect,
                                    },
                                ],
                            }}
                        >
                            <p>Body</p>
                        </DocsPage>
                    </DocsProvider>
                </PureformProvider>
            ));

            fireEvent.click(
                screen.getByRole("button", { name: "Copy Markdown" }),
            );
            await waitFor(() => {
                expect(writeText).toHaveBeenCalledWith(
                    "# Routing\n\nBody text.",
                );
            });
            expect(
                await screen.findByRole("button", { name: "Copied" }),
            ).toBeTruthy();

            const openTrigger = screen.getByRole("button", { name: "Open" });
            const selectMenuItem = async (label: string) => {
                fireEvent.click(openTrigger);
                const item = await screen.findByRole("menuitem", {
                    name: label,
                });
                fireEvent.pointerMove(item);
                fireEvent.pointerUp(item);
                fireEvent.click(item);
            };

            fireEvent.click(openTrigger);
            expect(
                await screen.findByRole("menuitem", { name: "Open in GitHub" }),
            ).toBeTruthy();
            expect(
                screen.getByRole("menuitem", { name: "View as Markdown" }),
            ).toBeTruthy();
            expect(
                screen.getByRole("menuitem", { name: "Open in Scira AI" }),
            ).toBeTruthy();
            expect(
                screen.getByRole("menuitem", { name: "Open in Cursor" }),
            ).toBeTruthy();

            const chatgptItem = screen.getByRole("menuitem", {
                name: "Open in ChatGPT",
            });
            fireEvent.pointerMove(chatgptItem);
            fireEvent.pointerUp(chatgptItem);
            fireEvent.click(chatgptItem);
            await waitFor(() => {
                expect(openSpy).toHaveBeenCalledWith(
                    expect.stringContaining(
                        encodeURIComponent(
                            "https://docs.example.com/docs/guides/routing.md",
                        ),
                    ),
                    "_blank",
                    "noopener,noreferrer",
                );
            });

            await selectMenuItem("Custom AI Action");
            await waitFor(() => {
                expect(customSelect).toHaveBeenCalledTimes(1);
            });
        } finally {
            Object.defineProperty(window, "open", {
                value: originalOpen,
                writable: true,
                configurable: true,
            });
        }
    });

    it("opens AskAiSheet from DocsLayout and streams answer with citations", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const ask = vi.fn<AskAiClient["ask"]>(async (_request, options) => {
            const citations = [{ title: "Installation", url: "/docs/install" }];
            options?.onEvent?.({ type: "citations", citations });
            options?.onEvent?.({ type: "text", delta: "Run " });
            options?.onEvent?.({
                type: "text",
                delta: "bun add pureform.",
            });
            options?.onEvent?.({ type: "done" });
            return { text: "Run bun add pureform.", citations };
        });
        const aiClient: AskAiClient = { ask };

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={aiClient}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        fireEvent.click(
            screen.getByRole("button", { name: "Open Ask Docs AI" }),
        );
        const textarea = await screen.findByLabelText(
            "Ask a documentation question",
        );
        const askButton = (await screen.findByRole("button", {
            name: "Ask",
            hidden: true,
        })) as HTMLButtonElement;
        expect(askButton.disabled).toBe(true);
        fireEvent.input(textarea, { target: { value: "   " } });
        expect(askButton.disabled).toBe(true);
        fireEvent.input(textarea, { target: { value: "How do I install?" } });
        await waitFor(() => {
            expect(askButton.disabled).toBe(false);
        });
        fireEvent.click(askButton);

        await waitFor(() => {
            expect(screen.getByText("Run bun add pureform.")).toBeTruthy();
        });
        const citationLink = screen.getByRole("link", { name: "Installation" });
        expect(citationLink).toBeTruthy();
        expect(ask).toHaveBeenCalledTimes(1);

        const sheetSurface = citationLink.closest("[data-state]");
        expect(sheetSurface?.getAttribute("data-state")).toBe("open");

        fireEvent.click(citationLink);
        await waitFor(() => {
            expect(sheetSurface?.getAttribute("data-state")).toBe("closed");
        });
    });

    it("handles downloadable client-side AI lifecycle (needs-download -> downloading -> ready) and model selection in AskAiSheet", async () => {
        window.localStorage.removeItem("pureform-docs:ai-model");
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        let ready = false;
        let selected = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
        const selectModel = vi.fn<NonNullable<AskAiClient["selectModel"]>>(
            async (modelId: string) => {
                selected = modelId;
                ready = false;
                return {
                    state: "needs-download" as const,
                    downloadSize:
                        modelId === "Qwen2.5-1.5B-Instruct-q4f16_1-MLC"
                            ? "~1.0 GB"
                            : "~380 MB",
                };
            },
        );
        const prepare = vi.fn<NonNullable<AskAiClient["prepare"]>>(
            async (options) => {
                options?.onProgress?.({
                    state: "downloading",
                    progress: 0.5,
                    detail: "Fetching weights...",
                });
                ready = true;
                return { state: "ready" };
            },
        );
        const aiClient: AskAiClient = {
            metadata: {
                runtime: "client",
                label: "WebLLM",
                downloadSize: "~380 MB",
            },
            models: [
                {
                    id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
                    label: "Qwen 2.5 0.5B",
                    downloadSize: "~380 MB",
                    requiredFeatures: [],
                },
                {
                    id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
                    label: "Qwen 2.5 1.5B",
                    downloadSize: "~1.0 GB",
                    requiredFeatures: [],
                },
                {
                    id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
                    label: "Llama 3.2 1B (FP16)",
                    downloadSize: "~700 MB",
                    requiredFeatures: ["shader-f16"],
                    disabled: true,
                    disabledReason: "Requires WebGPU shader-f16",
                },
            ],
            getSelectedModel: () => selected,
            selectModel,
            getStatus: async () =>
                ready
                    ? { state: "ready" }
                    : { state: "needs-download", downloadSize: "~380 MB" },
            prepare,
            ask: vi.fn<AskAiClient["ask"]>(async (_request, options) => {
                options?.onEvent?.({ type: "text", delta: "Local answer." });
                options?.onEvent?.({ type: "done" });
                return { text: "Local answer.", citations: [] };
            }),
        };

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={aiClient}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        fireEvent.click(
            screen.getByRole("button", { name: "Open Ask Docs AI" }),
        );

        expect(await screen.findByText("On-device · WebLLM")).toBeTruthy();
        expect(await screen.findByText("Model download required")).toBeTruthy();
        expect(screen.getByText("Download size: ~380 MB")).toBeTruthy();

        if (typeof Element.prototype.scrollTo !== "function") {
            Element.prototype.scrollTo = () => {};
        }

        const modelSelect = (await screen.findByRole("combobox", {
            name: "Model",
            hidden: true,
        })) as HTMLInputElement;
        expect(modelSelect.value).toBe("Qwen 2.5 0.5B");
        fireEvent.click(modelSelect);
        expect(
            await screen.findByText("Requires WebGPU shader-f16"),
        ).toBeTruthy();
        const options = await screen.findAllByRole("option", {
            name: "Qwen 2.5 1.5B",
            hidden: true,
        });
        const menuOption = options.find((el) => el.tagName !== "OPTION");
        expect(menuOption).toBeTruthy();
        fireEvent.click(menuOption!);
        await waitFor(() => {
            expect(selectModel).toHaveBeenCalledWith(
                "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
            );
            expect(modelSelect.value).toBe("Qwen 2.5 1.5B");
            expect(screen.getByText("Download size: ~1.0 GB")).toBeTruthy();
            expect(window.localStorage.getItem("pureform-docs:ai-model")).toBe(
                "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
            );
        });

        const downloadBtn = await screen.findByRole("button", {
            name: "Download model",
            hidden: true,
        });
        fireEvent.click(downloadBtn);

        await waitFor(() => {
            expect(prepare).toHaveBeenCalledTimes(1);
            expect(screen.queryByText("Model download required")).toBeNull();
        });

        const textarea = await screen.findByLabelText(
            "Ask a documentation question",
        );
        fireEvent.input(textarea, { target: { value: "Hello" } });
        fireEvent.click(
            await screen.findByRole("button", { name: "Ask", hidden: true }),
        );

        await waitFor(() => {
            expect(screen.getByText("Local answer.")).toBeTruthy();
        });
    });

    it("restores saved AI model from localStorage and falls back to default when unavailable", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const models = [
            { id: "model-a", label: "Model A" },
            { id: "model-b", label: "Model B" },
            {
                id: "model-disabled",
                label: "Model Disabled",
                disabled: true,
                disabledReason: "Requires WebGPU shader-f16",
            },
        ];

        let selected = "model-a";
        const selectModel = vi.fn<NonNullable<AskAiClient["selectModel"]>>(
            async (modelId: string) => {
                selected = modelId;
                return { state: "ready" as const };
            },
        );
        const aiClient: AskAiClient = {
            models,
            getModels: async () => models,
            getSelectedModel: () => selected,
            selectModel,
            getStatus: () => ({ state: "ready" }),
            ask: vi.fn<AskAiClient["ask"]>(),
        };

        window.localStorage.setItem("pureform-docs:ai-model", "model-b");
        const first = render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={aiClient}
                >
                    <AskAiSheet open onOpenChange={() => {}} />
                </DocsProvider>
            </PureformProvider>
        ));

        await waitFor(() => {
            expect(selectModel).toHaveBeenCalledWith("model-b");
            const combobox = screen.getByRole("combobox", {
                name: "Model",
                hidden: true,
            }) as HTMLInputElement;
            expect(combobox.value).toBe("Model B");
        });
        first.unmount();

        selected = "model-a";
        selectModel.mockClear();
        window.localStorage.setItem("pureform-docs:ai-model", "model-disabled");
        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={aiClient}
                >
                    <AskAiSheet open onOpenChange={() => {}} />
                </DocsProvider>
            </PureformProvider>
        ));

        await waitFor(() => {
            const combobox = screen.getByRole("combobox", {
                name: "Model",
                hidden: true,
            }) as HTMLInputElement;
            expect(combobox.value).toBe("Model A");
            expect(
                window.localStorage.getItem("pureform-docs:ai-model"),
            ).toBeNull();
        });
        expect(selectModel).not.toHaveBeenCalled();
    });

    it("renders DocsPageSkeleton as a shimmer placeholder", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsPage title="Introduction">
                        <DocsPageSkeleton />
                    </DocsPage>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(
            screen.getByRole("status", { name: "Loading document" }),
        ).toBeTruthy();
    });

    it("renders unavailable state and disables prompt when AI client is unavailable", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const aiClient: AskAiClient = {
            metadata: { runtime: "browser", label: "Browser AI" },
            getStatus: () => ({
                state: "unavailable",
                reason: "WebGPU is not enabled.",
            }),
            ask: vi.fn<AskAiClient["ask"]>(),
        };

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={aiClient}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        fireEvent.click(
            screen.getByRole("button", { name: "Open Ask Docs AI" }),
        );

        expect(
            await screen.findByText("AI assistant unavailable"),
        ).toBeTruthy();
        expect(screen.getByText("WebGPU is not enabled.")).toBeTruthy();
        const askButton = (await screen.findByRole("button", {
            name: "Ask",
            hidden: true,
        })) as HTMLButtonElement;
        expect(askButton.disabled).toBe(true);
    });

    it("resolves ordered AI client fallbacks and hides Ask AI when none are supported", async () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");
        const unavailableBrowser: AskAiClient = {
            metadata: { runtime: "browser", label: "Browser AI" },
            isSupported: async () => false,
            ask: vi.fn<AskAiClient["ask"]>(),
        };
        const availableWebLlm: AskAiClient = {
            metadata: { runtime: "client", label: "WebLLM" },
            isSupported: async () => true,
            getStatus: async () => ({ state: "ready" }),
            ask: vi.fn<AskAiClient["ask"]>(),
        };
        const unavailableWebLlm: AskAiClient = {
            metadata: { runtime: "client", label: "WebLLM" },
            isSupported: async () => false,
            ask: vi.fn<AskAiClient["ask"]>(),
        };

        const first = render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={[unavailableBrowser, availableWebLlm]}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const trigger = await screen.findByRole("button", {
            name: "Open Ask Docs AI",
        });
        fireEvent.click(trigger);
        expect(await screen.findByText("On-device · WebLLM")).toBeTruthy();
        first.unmount();

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    aiClient={[unavailableBrowser, unavailableWebLlm]}
                >
                    <DocsLayout title="Pureform Docs">
                        <DocsPage title="Introduction">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        await waitFor(() => {
            expect(
                screen.queryByRole("button", { name: "Open Ask Docs AI" }),
            ).toBeNull();
        });
    });

    it("renders TypeTable on Pureform Table from array and record inputs", () => {
        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <TypeTable
                    title="ButtonProps"
                    type={[
                        {
                            name: "variant",
                            type: '"solid" | "outline"',
                            required: true,
                            defaultValue: '"solid"',
                            description: "Visual style variant.",
                        },
                        {
                            name: "legacySize",
                            type: '"sm" | "lg"',
                            required: false,
                            deprecated: "Use size instead.",
                        },
                    ]}
                />
            </PureformProvider>
        ));

        expect(screen.getByText("ButtonProps")).toBeTruthy();
        expect(screen.getByRole("table", { name: "ButtonProps" })).toBeTruthy();
        expect(screen.getByText("variant")).toBeTruthy();
        expect(screen.getByText('"solid" | "outline"')).toBeTruthy();
        expect(screen.getByText('"solid"')).toBeTruthy();
        expect(screen.getByText("Visual style variant.")).toBeTruthy();
        expect(screen.getByText("Deprecated")).toBeTruthy();
        expect(screen.getByText(/Use size instead\./)).toBeTruthy();

        cleanup();

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <TypeTable
                    type={{
                        href: { type: "string", required: true },
                    }}
                />
            </PureformProvider>
        ));

        expect(screen.getByText("href")).toBeTruthy();
        expect(screen.getByText("string")).toBeTruthy();
        expect(screen.queryByText("Default")).toBeNull();
        expect(screen.queryByText("Description")).toBeNull();
    });

    it("renders MarkdownContent using MDX-provided components", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    mdxComponents={{
                        strong: (props: { children?: unknown }) => (
                            <strong data-testid="mdx-strong">
                                {props.children as string}
                            </strong>
                        ),
                    }}
                >
                    <MarkdownContent
                        content={
                            "Use **Framework adapters** (`@pureform-docs/solid-start`) and see [Adapters](/docs/adapters).\n\n- Item one\n- Item two"
                        }
                    />
                </DocsProvider>
            </PureformProvider>
        ));

        expect(screen.getByTestId("mdx-strong").textContent).toBe(
            "Framework adapters",
        );
        expect(screen.getByText("@pureform-docs/solid-start").tagName).toBe(
            "CODE",
        );
        expect(
            screen.getByRole("link", { name: "Adapters" }).getAttribute("href"),
        ).toBe("/docs/adapters");
        expect(screen.getByText("Item one")).toBeTruthy();
        expect(screen.getByText("Item two")).toBeTruthy();
    });

    it("preserves Breadcrumbs DOM nodes across sibling navigations without recreating rows", async () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "guides/index.mdx",
                    frontmatter: { title: "Guides" },
                    toc: [],
                    markdown: "# Guides",
                    load: noopLoad,
                },
                {
                    filePath: "guides/routing.mdx",
                    frontmatter: { title: "Routing" },
                    toc: [],
                    markdown: "# Routing",
                    load: noopLoad,
                },
                {
                    filePath: "guides/theming.mdx",
                    frontmatter: { title: "Theming" },
                    toc: [],
                    markdown: "# Theming",
                    load: noopLoad,
                },
            ],
            metas: [
                {
                    filePath: "guides/meta.json",
                    data: { title: "Guides", pages: ["routing", "theming"] },
                },
            ],
        });
        const adapter = createMemoryAdapter("/docs/guides/routing");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsPage title="Routing">
                        <p>Body</p>
                    </DocsPage>
                </DocsProvider>
            </PureformProvider>
        ));

        const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
        const parentLinkBefore = nav.querySelector("a");
        const currentSpanBefore = nav.querySelector('[data-current="true"]');
        expect(parentLinkBefore?.textContent).toBe("Guides");
        expect(currentSpanBefore?.textContent).toBe("Routing");

        adapter.useNavigate()("/docs/guides/theming");

        await waitFor(() => {
            expect(
                nav.querySelector('[data-current="true"]')?.textContent,
            ).toBe("Theming");
        });

        expect(nav.querySelector("a")).toBe(parentLinkBefore);
        expect(nav.querySelector('[data-current="true"]')).toBe(
            currentSpanBefore,
        );
    });

    it("renders custom DocsLayout slots with layout data and interactive callbacks", async () => {
        const { source, searchClient } = makeFixture();
        const adapter = createMemoryAdapter("/docs/installation");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    searchClient={searchClient}
                >
                    <DocsLayout
                        title="Custom Docs"
                        homeUrl="/home"
                        commandActions={[
                            {
                                id: "ping",
                                title: "Ping",
                                onSelect: () => {},
                            },
                        ]}
                        slots={{
                            brand: (p) => (
                                <a
                                    data-testid="custom-brand"
                                    href={p.homeUrl}
                                    class={p.classes.headerTitle}
                                >
                                    {p.title} ({p.pathname})
                                </a>
                            ),
                            menuTrigger: (p) => (
                                <button
                                    type="button"
                                    data-testid="custom-menu"
                                    aria-expanded={
                                        p.sidebarOpen ? "true" : "false"
                                    }
                                    onClick={p.toggleSidebar}
                                >
                                    Menu
                                </button>
                            ),
                            headerActions: (p) => (
                                <div data-testid="custom-actions">
                                    <span data-testid="has-search">
                                        {String(p.hasSearch)}
                                    </span>
                                    <button
                                        type="button"
                                        data-testid="open-search"
                                        onClick={() => p.setSearchOpen(true)}
                                    >
                                        Find
                                    </button>
                                </div>
                            ),
                            sidebarHeader: (p) => (
                                <div data-testid="sidebar-hdr">
                                    {p.tree.children.length} items
                                </div>
                            ),
                            sidebarFooter: () => (
                                <div data-testid="sidebar-ftr">v2</div>
                            ),
                            main: (p) => (
                                <main
                                    data-testid="custom-main"
                                    class={p.classes.main}
                                >
                                    {p.children}
                                </main>
                            ),
                            searchDialog: (p) => (
                                <div
                                    data-testid="custom-search-dialog"
                                    data-open={String(p.searchOpen)}
                                    data-actions={String(
                                        p.commandActions?.length ?? 0,
                                    )}
                                />
                            ),
                            aiSheet: () => null,
                        }}
                    >
                        <p>Hello slot world</p>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const brand = screen.getByTestId("custom-brand");
        expect(brand.getAttribute("href")).toBe("/home");
        expect(brand.textContent).toBe("Custom Docs (/docs/installation)");
        expect(screen.getByTestId("has-search").textContent).toBe("true");
        expect(screen.getAllByTestId("sidebar-hdr").length).toBeGreaterThan(0);
        expect(screen.getAllByTestId("sidebar-ftr").length).toBeGreaterThan(0);
        expect(screen.getByTestId("custom-main").textContent).toContain(
            "Hello slot world",
        );

        const menuBtn = screen.getByTestId("custom-menu");
        expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
        fireEvent.click(menuBtn);
        await waitFor(() => {
            expect(menuBtn.getAttribute("aria-expanded")).toBe("true");
        });

        const searchDialog = screen.getByTestId("custom-search-dialog");
        expect(searchDialog.getAttribute("data-open")).toBe("false");
        expect(searchDialog.getAttribute("data-actions")).toBe("1");
        fireEvent.click(screen.getByTestId("open-search"));
        await waitFor(() => {
            expect(searchDialog.getAttribute("data-open")).toBe("true");
        });
    });

    it("allows composing re-exported DocsLayout parts inside custom slots and hiding slots", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsLayout
                        title="Composed Docs"
                        slots={{
                            header: (p) => (
                                <div data-testid="wrapped-header">
                                    <DocsLayoutHeader
                                        {...p}
                                        brand={
                                            <DocsLayoutBrand
                                                title="Overridden Brand"
                                                homeUrl="/docs"
                                            />
                                        }
                                    />
                                </div>
                            ),
                            sidebar: (p) => (
                                <div data-testid="wrapped-sidebar">
                                    <DocsLayoutSidebar {...p} />
                                </div>
                            ),
                            mobileSidebar: () => (
                                <div data-testid="custom-mobile">
                                    <SidebarNav />
                                </div>
                            ),
                            main: (p) => (
                                <DocsLayoutMain {...p}>
                                    <section data-testid="wrapped-main">
                                        {p.children}
                                    </section>
                                </DocsLayoutMain>
                            ),
                            searchDialog: () => null,
                        }}
                    >
                        <p>Composed content</p>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(screen.getByTestId("wrapped-header")).toBeTruthy();
        expect(screen.getByText("Overridden Brand")).toBeTruthy();
        expect(screen.getByTestId("wrapped-sidebar")).toBeTruthy();
        expect(screen.getByTestId("custom-mobile")).toBeTruthy();
        expect(screen.getByTestId("wrapped-main").textContent).toContain(
            "Composed content",
        );
    });

    it("supports custom slots and re-exported parts for DocsPage, DocsFooter, and Toc", () => {
        const { source } = makeFixture();
        const adapter = createMemoryAdapter("/docs/guides/routing");

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={source.getPageTree()}>
                    <DocsPage
                        title="Installation"
                        description="Install the package"
                        toc={[
                            {
                                title: "Prerequisites",
                                id: "prerequisites",
                                depth: 2,
                            },
                            { title: "CLI", id: "cli", depth: 3 },
                        ]}
                        editUrl="https://example.com/edit"
                        lastModified="2025-01-15"
                        slots={{
                            header: (p) => (
                                <div data-testid="custom-page-header">
                                    <DocsPageHeader
                                        title={`${p.title} (slot)`}
                                        description={p.description}
                                        classes={p.classes}
                                    />
                                </div>
                            ),
                            prose: (p) => (
                                <div data-testid="custom-prose">
                                    <DocsPageProse classes={p.classes}>
                                        {p.children}
                                    </DocsPageProse>
                                </div>
                            ),
                            footer: (p) => (
                                <DocsFooter
                                    url={p.url}
                                    editUrl={p.editUrl}
                                    lastModified={p.lastModified}
                                    slots={{
                                        editLink: (fp) => (
                                            <a
                                                data-testid="custom-edit"
                                                href={fp.href}
                                            >
                                                Custom Edit
                                            </a>
                                        ),
                                        previous: (fp) => (
                                            <div data-testid="custom-prev">
                                                <DocsFooterCard
                                                    direction="previous"
                                                    item={fp.item}
                                                    classes={fp.classes}
                                                />
                                            </div>
                                        ),
                                    }}
                                />
                            ),
                            toc: (p) => (
                                <Toc
                                    items={p.toc}
                                    slots={{
                                        header: (tp) => (
                                            <div data-testid="custom-toc-hdr">
                                                <TocHeader
                                                    title={tp.title}
                                                    progressPercent={
                                                        tp.progressPercent
                                                    }
                                                    classes={tp.classes}
                                                />
                                                <span>{tp.items.length}</span>
                                            </div>
                                        ),
                                        item: (tp) => (
                                            <a
                                                data-testid={`toc-item-${tp.item.id}`}
                                                href={`#${tp.item.id}`}
                                            >
                                                {tp.item.title}
                                            </a>
                                        ),
                                    }}
                                />
                            ),
                        }}
                    >
                        <p>Install body</p>
                    </DocsPage>
                </DocsProvider>
            </PureformProvider>
        ));

        expect(screen.getByTestId("custom-page-header").textContent).toContain(
            "Installation (slot)",
        );
        expect(screen.getByTestId("custom-prose").textContent).toContain(
            "Install body",
        );
        expect(screen.getByTestId("custom-edit").getAttribute("href")).toBe(
            "https://example.com/edit",
        );
        expect(screen.getByTestId("custom-prev").textContent).toContain(
            "Introduction",
        );
        expect(screen.getAllByTestId("custom-toc-hdr").length).toBeGreaterThan(
            0,
        );
        expect(
            screen.getAllByTestId("toc-item-prerequisites").length,
        ).toBeGreaterThan(0);
    });

    it("supports custom slots and re-exported parts for Sidebar, Breadcrumbs, and SearchDialog", async () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "guides/index.mdx",
                    frontmatter: { title: "Guides" },
                    toc: [],
                    markdown: "# Guides",
                    load: noopLoad,
                },
                {
                    filePath: "guides/routing.mdx",
                    frontmatter: { title: "Routing" },
                    toc: [],
                    markdown: "# Routing details",
                    load: noopLoad,
                },
            ],
            metas: [
                {
                    filePath: "guides/meta.json",
                    data: { title: "Guides", pages: ["routing"] },
                },
            ],
        });
        const engine = createBuiltinSearchEngine();
        await engine.index(
            source.getPages().map((page) => extractSearchDocument(page)),
        );
        const searchClient = createStaticSearchClient(
            () => engine.serialize(),
            createBuiltinSearchEngine(),
        );
        const adapter = createMemoryAdapter("/docs/guides/routing");
        const OpenSearchButton = () => {
            const ctx = useDocsContext();
            return (
                <button
                    type="button"
                    data-testid="open-search-btn"
                    onClick={() => ctx.setSearchOpen(true)}
                >
                    Open Search
                </button>
            );
        };

        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={adapter}
                    tree={source.getPageTree()}
                    searchClient={searchClient}
                >
                    <Sidebar
                        slots={{
                            header: (p) => (
                                <div data-testid="sb-hdr">
                                    {p.tree.children.length}
                                </div>
                            ),
                            footer: () => <div data-testid="sb-ftr">end</div>,
                        }}
                    />
                    <Breadcrumbs
                        slots={{
                            separator: () => (
                                <span data-testid="crumb-sep">/</span>
                            ),
                            item: (p) => (
                                <span data-testid={`crumb-${p.index}`}>
                                    <BreadcrumbsItem
                                        item={p.item}
                                        isLast={p.isLast}
                                        classes={p.classes}
                                    />
                                </span>
                            ),
                        }}
                    />
                    <OpenSearchButton />
                    <SearchDialog
                        actions={[
                            {
                                id: "custom-act",
                                title: "Run Action",
                                onSelect: () => {},
                            },
                        ]}
                        slots={{
                            hit: (p) => (
                                <div data-testid={`custom-hit-${p.hit.id}`}>
                                    <SearchDialogHitItem
                                        hit={p.hit}
                                        active={p.active}
                                        onSelect={p.onSelect}
                                        classes={p.classes}
                                    />
                                </div>
                            ),
                            action: (p) => (
                                <div
                                    data-testid={`custom-action-${p.action.id}`}
                                >
                                    <SearchDialogActionItem
                                        action={p.action}
                                        active={p.active}
                                        onSelect={p.onSelect}
                                        classes={p.classes}
                                    />
                                </div>
                            ),
                        }}
                    />
                </DocsProvider>
            </PureformProvider>
        ));

        expect(screen.getByTestId("sb-hdr").textContent).toBe("1");
        expect(screen.getByTestId("sb-ftr").textContent).toBe("end");
        expect(screen.getByTestId("crumb-sep").textContent).toBe("/");
        expect(screen.getByTestId("crumb-0").textContent).toBe("Guides");
        expect(screen.getByTestId("crumb-1").textContent).toBe("Routing");

        fireEvent.click(screen.getByTestId("open-search-btn"));
        expect(
            await screen.findByTestId("custom-action-custom-act"),
        ).toBeTruthy();

        const input = screen.getByPlaceholderText(
            "Search docs or run a command…",
        );
        fireEvent.input(input, { target: { value: "Routing" } });
        await waitFor(() => {
            expect(
                screen.getByTestId("custom-hit-/docs/guides/routing"),
            ).toBeTruthy();
        });
    });

    it("uncollapses collapsed ancestors and scrolls highlighted tree item into view on navigate", async () => {
        const nestedTree: PageTreeRoot = {
            name: "Docs",
            children: [
                { type: "page", name: "Intro", url: "/docs" },
                {
                    type: "folder",
                    name: "Section",
                    defaultOpen: false,
                    children: [
                        {
                            type: "folder",
                            name: "Nested",
                            defaultOpen: false,
                            children: [
                                {
                                    type: "page",
                                    name: "Deep Page",
                                    url: "/docs/section/nested/deep",
                                },
                            ],
                        },
                    ],
                },
            ],
        };

        const adapter = createMemoryAdapter("/docs");
        const scrollIntoViewMock = vi.fn();

        const { container } = render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={nestedTree}>
                    <Sidebar />
                </DocsProvider>
            </PureformProvider>
        ));

        const nav = container.querySelector("nav")!;
        nav.style.overflowY = "auto";

        expect(
            screen.queryByRole("treeitem", { name: "Deep Page" }),
        ).toBeNull();

        const origGetBCR = HTMLElement.prototype.getBoundingClientRect;
        const origScrollIntoView = HTMLElement.prototype.scrollIntoView;
        HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;
        HTMLElement.prototype.getBoundingClientRect = function (
            this: HTMLElement,
        ) {
            if (this === nav) {
                return {
                    top: 0,
                    bottom: 100,
                    left: 0,
                    right: 200,
                    width: 200,
                    height: 100,
                    x: 0,
                    y: 0,
                    toJSON: () => {},
                } as DOMRect;
            }
            if (this.getAttribute("href") === "/docs/section/nested/deep") {
                return {
                    top: 300,
                    bottom: 330,
                    left: 0,
                    right: 200,
                    width: 200,
                    height: 30,
                    x: 0,
                    y: 300,
                    toJSON: () => {},
                } as DOMRect;
            }
            if (this.getAttribute("href") === "/docs") {
                return {
                    top: 10,
                    bottom: 40,
                    left: 0,
                    right: 200,
                    width: 200,
                    height: 30,
                    x: 0,
                    y: 10,
                    toJSON: () => {},
                } as DOMRect;
            }
            return origGetBCR.call(this);
        };

        try {
            adapter.useNavigate()("/docs/section/nested/deep");

            await waitFor(() => {
                const deepItem = screen.getByRole("treeitem", {
                    name: "Deep Page",
                });
                expect(deepItem.getAttribute("aria-current")).toBe("page");
            });

            await waitFor(() => {
                expect(scrollIntoViewMock).toHaveBeenCalledWith({
                    behavior: "smooth",
                    block: "nearest",
                    inline: "nearest",
                });
            });

            // Navigating to an already-visible item should not call scrollIntoView again
            scrollIntoViewMock.mockClear();
            adapter.useNavigate()("/docs");

            await waitFor(() => {
                const introItem = screen.getByRole("treeitem", {
                    name: "Intro",
                });
                expect(introItem.getAttribute("aria-current")).toBe("page");
            });
            expect(scrollIntoViewMock).not.toHaveBeenCalled();
        } finally {
            HTMLElement.prototype.getBoundingClientRect = origGetBCR;
            HTMLElement.prototype.scrollIntoView = origScrollIntoView;
        }
    });

    it("does not jump sidebar scroll position when clicking an already-visible folder branch", async () => {
        const tree: PageTreeRoot = {
            name: "Docs",
            children: [
                { type: "page", name: "Intro", url: "/docs" },
                {
                    type: "folder",
                    name: "Reference",
                    defaultOpen: true,
                    index: {
                        type: "page",
                        name: "Reference",
                        url: "/docs/reference",
                    },
                    children: [
                        {
                            type: "page",
                            name: "Configuration",
                            url: "/docs/reference/configuration",
                        },
                        {
                            type: "page",
                            name: "Core API",
                            url: "/docs/reference/core-api",
                        },
                    ],
                },
                {
                    type: "folder",
                    name: "Guides",
                    defaultOpen: true,
                    children: [
                        {
                            type: "page",
                            name: "Routing",
                            url: "/docs/guides/routing",
                        },
                    ],
                },
            ],
        };

        const adapter = createMemoryAdapter("/docs");
        const { container } = render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={adapter} tree={tree}>
                    <Sidebar />
                </DocsProvider>
            </PureformProvider>
        ));

        const aside = container.querySelector("aside")!;
        aside.style.overflowY = "auto";
        aside.scrollTop = 95;

        const refLink = container.querySelector<HTMLAnchorElement>(
            'a[href="/docs/reference"]',
        )!;
        expect(refLink).toBeTruthy();

        const origFocus = HTMLElement.prototype.focus;
        const origGetBCR = HTMLElement.prototype.getBoundingClientRect;
        HTMLElement.prototype.focus = function (
            this: HTMLElement,
            options?: FocusOptions,
        ) {
            // Simulate browser focus-scrolling when an expanded branch treeitem
            // receives focus without preventScroll while its children extend
            // past the scroll container's bottom.
            if (
                !options?.preventScroll &&
                this.getAttribute("data-part") === "branch"
            ) {
                aside.scrollTop = 296;
            }
            return origFocus.call(this, options);
        };
        HTMLElement.prototype.getBoundingClientRect = function (
            this: HTMLElement,
        ) {
            if (this === aside) {
                return {
                    top: 65,
                    bottom: 801,
                    left: 0,
                    right: 256,
                    width: 256,
                    height: 736,
                    x: 0,
                    y: 65,
                    toJSON: () => {},
                } as DOMRect;
            }
            if (this === refLink) {
                return {
                    top: 729,
                    bottom: 777,
                    left: 12,
                    right: 243,
                    width: 231,
                    height: 48,
                    x: 12,
                    y: 729,
                    toJSON: () => {},
                } as DOMRect;
            }
            return origGetBCR.call(this);
        };

        // Simulate real browser trusted-click dispatch where microtasks flush
        // after each listener returns (between capture and delegated bubble).
        const clickWithMicrotaskFlush = (target: Element) => {
            const origQueueMicrotask = globalThis.queueMicrotask;
            globalThis.queueMicrotask = (callback: VoidFunction) => {
                callback();
            };
            try {
                fireEvent.click(target);
            } finally {
                globalThis.queueMicrotask = origQueueMicrotask;
            }
        };

        try {
            clickWithMicrotaskFlush(refLink);

            await waitFor(() => {
                expect(refLink.getAttribute("aria-current")).toBe("page");
            });
            expect(aside.scrollTop).toBe(95);

            // Non-index collapsible folder click should also not jump scroll
            const guidesControl = Array.from(
                container.querySelectorAll<HTMLElement>(
                    '[data-part="branch-control"]',
                ),
            ).find((el) => el.textContent?.trim() === "Guides")!;
            expect(guidesControl).toBeTruthy();

            aside.scrollTop = 120;
            clickWithMicrotaskFlush(guidesControl);
            expect(aside.scrollTop).toBe(120);
        } finally {
            HTMLElement.prototype.focus = origFocus;
            HTMLElement.prototype.getBoundingClientRect = origGetBCR;
        }
    });

    it("forwards DocsProvider prefetch to PageTree and DocsFooter (defaulting footer to viewport)", () => {
        const seen: Array<{ href: string; prefetch: unknown }> = [];
        const baseAdapter = createMemoryAdapter("/docs");
        const trackingAdapter = {
            ...baseAdapter,
            Link: (props: Parameters<typeof baseAdapter.Link>[0]) => {
                seen.push({
                    href: props.href,
                    prefetch: props.prefetch,
                });
                const Inner = baseAdapter.Link;
                return <Inner {...props} />;
            },
        };
        const prefetchTree: PageTreeRoot = {
            name: "Docs",
            children: [
                { type: "page", name: "Introduction", url: "/docs" },
                { type: "page", name: "Quick Start", url: "/docs/start" },
            ],
        };

        const { unmount } = render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider adapter={trackingAdapter} tree={prefetchTree}>
                    <DocsLayout title="Docs">
                        <DocsPage title="Introduction" url="/docs">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const footerDefault = seen.find(
            (entry) =>
                entry.href === "/docs/start" && entry.prefetch === "viewport",
        );
        expect(footerDefault).toBeDefined();
        unmount();

        seen.length = 0;
        render(() => (
            <PureformProvider registry={createTestRegistry()}>
                <DocsProvider
                    adapter={trackingAdapter}
                    tree={prefetchTree}
                    prefetch="render"
                >
                    <DocsLayout title="Docs">
                        <DocsPage title="Introduction" url="/docs">
                            <p>Body</p>
                        </DocsPage>
                    </DocsLayout>
                </DocsProvider>
            </PureformProvider>
        ));

        const startLinks = seen.filter((entry) => entry.href === "/docs/start");
        expect(startLinks.length).toBeGreaterThanOrEqual(2);
        expect(startLinks.every((entry) => entry.prefetch === "render")).toBe(
            true,
        );
    });
});
