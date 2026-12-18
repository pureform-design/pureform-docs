# pureform-docs Architecture Design

## 1. Problem & Constraints

Build a Fumadocs-inspired documentation framework powered by [`@pureform`](https://github.com/pureform-design/pureform) (UI primitives + theme/token system) and [`@pureform-mdx`](https://github.com/pureform-design/pureform-mdx) (MDX compilation, rehype transforms, TOC, GFM upgrades, Markdown downgrade, and MDX element bindings).

### Hard Constraints

- **Framework-agnostic core:** Content modeling, `meta.json` page-tree building, navigation helpers (breadcrumbs, prev/next, folder tabs), i18n locale resolution, search contracts, and `llms.txt` generation must have zero dependency on Solid, React, or any router/meta-framework.
- **Target runtimes (first-class):**
    1. **Solid 2** — standalone SPA/SSR (non-Start mode) and **Solid Start** mode.
    2. **TanStack Start** — both **React 19** and **Solid 2** flavors.
- **Host Pureform consumption:** UI packages (`@pureform-docs/solid`, `@pureform-docs/react`) must follow the established `pureform-mdx` pattern: peer-depend on `@pureform/*` and `@pureform-mdx/*`, inherit the host app's `<PureformProvider registry={registry}>`, and never bundle or hardcode a CSS adapter (Panda, Tailwind, or plain CSS all work via `registry.vars.tokenPrefix`).
- **Pluggable abstractions:** Routing/navigation, search engines, and content loaders are behind clean TypeScript contracts with built-in defaults and dedicated adapter packages.
- **Direct `dist/` package exports:** Match `pureform-mdx` conventions (Solid packages preserve `.jsx` with `"solid"` condition; React packages emit `.mjs` with `"use client"` directives).

---

## 2. Package Architecture & Dependency DAG

```
                    ┌──────────────────────────────┐
                    │     @pureform-docs/core      │  (0 framework deps)
                    │  page-tree, source, nav,     │
                    │  search contract + builtin,  │
                    │  i18n, llms.txt, adapter API │
                    └──────────────┬───────────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┬─────────────────────────┐
         ▼                         ▼                         ▼                         ▼
┌─────────────────┐   ┌────────────────────────┐  ┌─────────────────────┐  ┌──────────────────────┐
│@pureform-docs/  │   │@pureform-docs/         │  │@pureform-docs/      │  │@pureform-docs/       │
│vite             │   │search-orama            │  │search-minisearch    │  │solid   /   react     │
│(wraps @pureform-│   │(Orama SearchEngine     │  │(MiniSearch          │  │(DocsLayout, Sidebar, │
│ mdx/vite +      │   │ adapter)               │  │ SearchEngine)       │  │ TOC, SearchDialog,   │
│ virtual modules)│   └────────────────────────┘  └─────────────────────┘  │ Breadcrumbs, Footer) │
└─────────────────┘                                                        └──────────┬───────────┘
                                                                                      │
                                                           ┌──────────────────────────┴──────────────────────────┐
                                                           ▼                                                     ▼
                                              ┌──────────────────────────┐                         ┌──────────────────────────┐
                                              │@pureform-docs/           │                         │@pureform-docs/           │
                                              │solid-start               │                         │tanstack-start            │
                                              │(router-agnostic Start +  │                         │(shared agnostic server   │
                                              │ ./solid-router,          │                         │ & loader helpers)        │
                                              │ ./tanstack-router)       │                         └────────────┬─────────────┘
                                              └──────────────────────────┘                                      │
                                                                                               ┌────────────────┴────────────────┐
                                                                                               ▼                                 ▼
                                                                                 ┌──────────────────────────┐      ┌──────────────────────────┐
                                                                                 │@pureform-docs/           │      │@pureform-docs/           │
                                                                                 │tanstack-start-react      │      │tanstack-start-solid      │
                                                                                 │(React router + re-exports│      │(Solid router + re-exports│
                                                                                 │ tanstack-start)          │      │ tanstack-start)          │
                                                                                 └──────────────────────────┘      └──────────────────────────┘
```

### Package Responsibilities

| Package                               | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Key Peer / Direct Dependencies                                                                                                            |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `@pureform-docs/core`                 | Pure TS data structures, `meta.json` tree builder, source loader, navigation helpers, i18n, `llms.txt` builder, `FrameworkAdapter` contract, `SearchEngine` contract + built-in BM25/prefix search engine + static/server handlers.                                                                                                                                                                                                                                                                                         | `@pureform-mdx/core` (types/slugs), `zod` (schema validation for `meta.json` & frontmatter)                                               |
| `@pureform-docs/vite`                 | Vite plugin (`pureformDocs()`) that discovers `.mdx`/`.md` + `meta.json` files, composes `@pureform-mdx/vite`, exposes virtual modules (`virtual:pureform-docs/source`, `virtual:pureform-docs/search`, `virtual:pureform-docs/llms`), supports HMR, and emits static search index + `llms.txt` + `.md` files.                                                                                                                                                                                                              | `@pureform-docs/core`, `@pureform-mdx/vite`, peer `vite`                                                                                  |
| `@pureform-docs/search-orama`         | Orama (`@orama/orama`) implementation of `SearchEngine` supporting serialization/deserialization for static builds and in-memory server search.                                                                                                                                                                                                                                                                                                                                                                             | `@pureform-docs/core`, peer `@orama/orama`                                                                                                |
| `@pureform-docs/search-minisearch`    | MiniSearch (`minisearch`) implementation of `SearchEngine` supporting serialized JSON index + server search.                                                                                                                                                                                                                                                                                                                                                                                                                | `@pureform-docs/core`, peer `minisearch`                                                                                                  |
| `@pureform-docs/solid`                | Solid 2 UI shell & components built on `@pureform/solid` + `@pureform-mdx/solid`: `DocsProvider`, `DocsLayout`, `DocsPage`, `Sidebar`, `PageTree`, `Toc` (with scrollspy), `Breadcrumbs`, `DocsFooter` (prev/next), `SearchDialog`, `ThemeToggle`, `LocaleSelect`, plus standalone (non-Start) router adapter (`createBrowserAdapter`, `createHashAdapter`).                                                                                                                                                                | `@pureform-docs/core`, peer `solid-js`, `@solidjs/web`, `@pureform/solid`, `@pureform-mdx/solid`                                          |
| `@pureform-docs/react`                | React 19 UI shell & components with full API/visual parity with `@pureform-docs/solid`, built on `@pureform/react` + `@pureform-mdx/react`, plus standalone browser adapter.                                                                                                                                                                                                                                                                                                                                                | `@pureform-docs/core`, peer `react`, `react-dom`, `@pureform/react`, `@pureform-mdx/react`                                                |
| `@pureform-docs/solid-start`          | Router-agnostic Solid v2 Start mode (`@solidjs/vite-plugin` `start: { ... }` + `filesystem-routing`) integration: root entrypoint exports reusable building blocks (`createSolidStartAdapter`, `<SolidStartDocsProvider adapter={...}>`, `resolveSolidStartPage`, and standard Web `Request -> Response` API handlers for `/api/search`, `/llms.txt`, `/*.md`) that any custom or lesser-known router can adapt. Built-in subpaths (`./tanstack-router`, `./solid-router`) are thin wrappers over those exact root exports. | `@pureform-docs/core`, `@pureform-docs/solid`, peer `solid-js`, `@solidjs/web`, optional peer `@tanstack/solid-router`, `@solidjs/router` |
| `@pureform-docs/tanstack-start`       | Framework-agnostic TanStack Start layer: catch-all slug/loader helpers, server route handlers for `/api/search`, `/llms.txt`, and `/*.md`, and shared Vite/start config helpers (no React or Solid peer deps).                                                                                                                                                                                                                                                                                                              | `@pureform-docs/core`                                                                                                                     |
| `@pureform-docs/tanstack-start-react` | React 19 TanStack Start entry package: `TanStackDocsProvider` bridging `@tanstack/react-router` + `@pureform-docs/react`, plus full re-export of `@pureform-docs/tanstack-start`.                                                                                                                                                                                                                                                                                                                                           | `@pureform-docs/core`, `@pureform-docs/tanstack-start`, `@pureform-docs/react`, peer `@tanstack/react-router`, `@tanstack/react-start`    |
| `@pureform-docs/tanstack-start-solid` | Solid 2 TanStack Start entry package: `TanStackDocsProvider` bridging `@tanstack/solid-router` + `@pureform-docs/solid`, plus full re-export of `@pureform-docs/tanstack-start`.                                                                                                                                                                                                                                                                                                                                            | `@pureform-docs/core`, `@pureform-docs/tanstack-start`, `@pureform-docs/solid`, peer `@tanstack/solid-router`, `@tanstack/solid-start`    |

---

## 3. Core Interfaces & Data Shapes

All contracts live in `@pureform-docs/core` and are designed to be JSON-serializable across SSR/server-to-client boundaries (except lazy module loaders and UI component functions).

### 3.1 Page Tree & `meta.json`

```ts
export interface MetaJson {
    readonly title?: string | undefined;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly root?: boolean | undefined; // Promotes folder to a top-level docs tab/section
    readonly defaultOpen?: boolean | undefined;
    readonly collapsible?: boolean | undefined;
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
```

### 3.2 Source Loader & Page Record

```ts
import type { TocEntry } from "@pureform-mdx/core";

export interface DocsFrontmatter {
    readonly title: string;
    readonly description?: string | undefined;
    readonly icon?: string | undefined;
    readonly full?: boolean | undefined; // Hide TOC for full-width pages
    readonly [key: string]: unknown;
}

export interface DocsPage<TModule = unknown> {
    readonly slugs: readonly string[];
    readonly url: string;
    readonly locale?: string | undefined;
    readonly filePath: string;
    readonly data: DocsFrontmatter;
    readonly toc: readonly TocEntry[];
    /** Lazy or eager MDX module loader (resolved client/SSR side). */
    readonly load: () => Promise<TModule>;
    /** Optional downgraded GFM markdown (for llms.txt & .md routes). */
    readonly markdown?: string | undefined;
}

export interface DocsSource<TModule = unknown> {
    readonly baseUrl: string;
    readonly i18n?: I18nConfig | undefined;
    getPage(
        slugs?: readonly string[],
        locale?: string,
    ): DocsPage<TModule> | undefined;
    getPages(locale?: string): readonly DocsPage<TModule>[];
    getPageTree(locale?: string): PageTreeRoot;
    getLanguages(): readonly string[];
    generateParams(): readonly {
        readonly slug: readonly string[];
        readonly lang?: string;
    }[];
}
```

### 3.3 Navigation Helpers (Pure Functions in `@pureform-docs/core`)

- `findBreadcrumbs(tree: PageTreeRoot, url: string): readonly BreadcrumbItem[]`
- `findNeighbour(tree: PageTreeRoot, url: string): { previous?: PageTreeItem; next?: PageTreeItem }`
- `getSidebarTabs(tree: PageTreeRoot): readonly SidebarTab[]` (extracts `root: true` folders into switcher tabs)
- `flattenTree(tree: PageTreeRoot): readonly PageTreeItem[]`

### 3.4 Search Contract & Engines

```ts
export interface SearchDocument {
    readonly id: string;
    readonly url: string;
    readonly title: string;
    readonly description?: string | undefined;
    readonly locale?: string | undefined;
    readonly tag?: string | undefined; // e.g., root tab / section
    readonly headings: readonly {
        readonly id: string;
        readonly content: string;
    }[];
    readonly content: string; // Plain text stripped from downgraded markdown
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
```

- **Built-in engine (`createBuiltinSearchEngine()`):** Zero-dependency inverted index with BM25-style term scoring, prefix matching, heading boost, locale/tag filtering, and compact JSON serialization.
- **Adapter packages:**
    - `@pureform-docs/search-orama`: `createOramaSearchEngine(options?)` implementing `SearchEngine`.
    - `@pureform-docs/search-minisearch`: `createMiniSearchEngine(options?)` implementing `SearchEngine`.
- **Client & Server transport helpers in `@pureform-docs/core`:**
    - `createServerSearchHandler(engine)` — standard Web `Request -> Response` handler (works identically in Solid Start, TanStack Start, Bun, Cloudflare, Node).
    - `createStaticSearchClient(loadIndex, engine)` — fetches static JSON index once and queries client-side (ideal for standalone Solid SPA / static deploys).
    - `createRemoteSearchClient(endpoint)` — fetches `/api/search?query=...&locale=...&tag=...`.

### 3.5 Framework Adapter Contract

```ts
export interface DocsLinkProps {
    readonly href: string;
    readonly class?: string | undefined;
    readonly className?: string | undefined;
    readonly external?: boolean | undefined;
    readonly prefetch?: boolean | undefined;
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
}

export interface FrameworkAdapter<TLink = unknown> {
    readonly name: string;
    /** Reactive or synchronous current pathname getter. */
    readonly usePathname: () => () => string;
    /** Programmatic navigation (e.g., from SearchDialog selection). */
    readonly useNavigate: () => (href: string) => void;
    /** Link component matching the host router (`A`, TanStack `Link`, or `<a>`). */
    readonly Link: TLink;
}
```

### 3.6 Vite Plugin & Virtual Modules (`@pureform-docs/vite`)

```ts
export interface PureformDocsViteOptions {
    /**
     * Optional path to a Fumadocs-style config file (e.g. `"docs.config.ts"` exporting `defineDocsConfig(...)`).
     * When omitted and `dir` is not provided inline, `@pureform-docs/vite` auto-discovers `docs.config.{ts,mts,js,mjs}`.
     */
    readonly configFile?: string | undefined;
    /** Root directory containing MDX docs (e.g. `"content/docs"`). Required unless supplied via `docs.config.ts`. */
    readonly dir?: string | undefined;
    /** URL prefix (defaults to `"/docs"`). */
    readonly baseUrl?: string | undefined;
    /** Optional i18n configuration. */
    readonly i18n?: I18nConfig | undefined;
    /** Target UI framework (`"solid" | "react" | "auto"`). Forwarded to `@pureform-mdx/vite`. */
    readonly framework?: "solid" | "react" | "auto" | undefined;
    /** Search index generation options (`"static" | "server" | "both" | false`). */
    readonly search?:
        | boolean
        | {
              readonly mode?: "static" | "server" | "both";
              readonly engine?: SearchEngine;
          }
        | undefined;
    /** Emit `llms.txt` and per-page `.md` files. Defaults to `true`. */
    readonly llms?: boolean | LlmsOptions | undefined;
    /** Extra options forwarded to `pureformMdx(...)`. */
    readonly mdx?: PureformMdxOptions | undefined;
}
```

Virtual modules provided:

- `virtual:pureform-docs/source` — exports `source: DocsSource`, `tree: PageTreeRoot`, `pages: DocsPage[]`.
- `virtual:pureform-docs/search` — exports `documents: SearchDocument[]` (or pre-serialized static index).
- `virtual:pureform-docs/llms` — exports `llmsTxt: string`, `markdownBySlug: Record<string, string>`.

HMR behavior:

- Watching `dir` via Vite's `configureServer`: adding/removing `.mdx` files or editing `meta.json` invalidates the virtual modules and triggers a clean full-module graph update.

---

## 4. Worked Example (Definition of Done Target)

A single shared fixture (`fixtures/docs-site/`) exercises all hard parts and is reused across unit, Vite plugin, Solid, React, Solid Start, and TanStack Start tests:

### Happy Path

- `content/docs/index.mdx` (frontmatter: `title: "Introduction"`, headings `h2`/`h3`, GFM alert, code tabs)
- `content/docs/meta.json` (`pages: ["index", "---Guides---", "guides", "[GitHub](https://github.com/pureform-design/pureform-docs)"]`)
- `content/docs/guides/meta.json` (`title: "Guides"`, `root: true`, `pages: ["getting-started", "...", "!draft-notes"]`)
- `content/docs/guides/getting-started.mdx`, `content/docs/guides/routing.mdx`, `content/docs/guides/draft-notes.mdx`
- Expected outputs:
    - `getPageTree()` produces ordered root with separator `"Guides"`, root folder `"Guides"` containing `getting-started` then `routing`, excluding `draft-notes`, plus external link `"GitHub"`.
    - `findBreadcrumbs(tree, "/docs/guides/routing")` returns `[{ name: "Guides", url: undefined }, { name: "Routing", url: "/docs/guides/routing" }]`.
    - `findNeighbour(tree, "/docs/guides/getting-started")` returns `{ previous: Introduction, next: Routing }`.
    - Search for `"routing"` returns `routing` ranked above non-matching pages across Builtin, Orama, and MiniSearch engines with consistent `SearchHit` shape.
    - `llms.txt` lists all non-excluded pages with titles, URLs, descriptions, and links to `.md` endpoints.

### Complexities

- **i18n:** `content/docs/en/index.mdx` + `content/docs/ja/index.mdx` with fallback to default locale when a page is missing in `ja`.
- **Multi-root tabs:** Switching between two `root: true` folders filters the sidebar tree to the active root tab.
- **SSR + Hydration:** Rendering `<DocsLayout>` + `<DocsPage>` in Solid 2 (Start + standalone) and React 19 (TanStack Start) with `<PureformProvider registry={registry}>` produces matching DOM without hydration warnings and preserves active TOC scrollspy + keyboard-accessible `SearchDialog` (`Cmd/Ctrl+K`).
- **HMR:** Editing `meta.json` in dev mode updates the sidebar order without restarting Vite.

### Edge Cases

- Malformed `meta.json` (invalid JSON or schema violation) -> clear, actionable error with file path and line/field details.
- Duplicate slug collision (e.g., `foo.mdx` and `foo/index.mdx`) -> deterministic validation error at build/load time.
- Missing frontmatter `title` -> falls back cleanly to humanized filename or first `h1`, never crashes.
- Unknown route slug -> `getPage()` returns `undefined`, adapter renders 404 cleanly.
- Empty search query or zero hits -> returns `[]` without throwing.

---

## 5. Alternatives Considered & Rejected

1. **Subpath exports for meta-frameworks inside `@pureform-docs/solid` and `@pureform-docs/react` (or a single combined `@pureform-docs/tanstack-start` with optional React + Solid peers):**
    - _Rejected:_ Mixes optional peer dependencies (`@solidjs/start`, `@tanstack/react-start`, `@tanstack/solid-start`) into the core UI packages or forces React and Solid peers into one TanStack package. Dedicated adapter packages (`@pureform-docs/solid-start`, `@pureform-docs/tanstack-start` shared core, `@pureform-docs/tanstack-start-react`, and `@pureform-docs/tanstack-start-solid`) keep every consumer's peer dependency graph clean and minimal.
2. **Bundling a single third-party search library (Orama or MiniSearch) into `@pureform-docs/core`:**
    - _Rejected:_ Adds bundle weight and lock-in for simple docs sites while still not covering users who prefer the other engine. Providing a zero-dep built-in engine in `@pureform-docs/core` plus `@pureform-docs/search-orama` and `@pureform-docs/search-minisearch` adapters gives zero-config out of the box and clean opt-in upgrades.
3. **Re-implementing MDX compilation in `@pureform-docs/vite`:**
    - _Rejected:_ `@pureform-mdx/vite` already solves GFM, frontmatter, heading slugs, compile-time TOC, alerts, code tabs, Shiki, Solid class normalization, and Markdown downgrade. `@pureform-docs/vite` composes `pureformMdx()` directly.

---

## 6. Failure Modes & Error Handling

- **Invalid `meta.json` / frontmatter:** Validated with `zod`; errors include absolute/relative file path and invalid key.
- **Slug collisions:** Detected during source construction; throws `DocsSourceError` with both conflicting file paths.
- **SSR browser APIs (`window`, `IntersectionObserver`, `localStorage`):** Guarded in UI components (`Toc` scrollspy, `SearchDialog` shortcut listener, `ThemeToggle`) so SSR never throws `ReferenceError`.
- **Missing adapter context:** Calling `useDocsContext()` outside `<DocsProvider>` throws a clear developer error naming the missing provider.

---

## 7. Testing & Rollout Strategy

- **Unit & contract tests (Vitest + TypeScript typecheck):** Every package has `vitest.config.unit.ts`. Shared `SearchEngine` conformance test suite runs against Builtin, Orama, and MiniSearch.
- **Vite plugin integration tests:** Temp-dir fixture tests verifying virtual module resolution, `meta.json` ordering, `llms.txt` emission, and HMR invalidation.
- **UI component tests:** `jsdom` + `@solidjs/testing-library` / `@testing-library/react` verifying `DocsLayout`, `Sidebar`, `PageTree`, `Toc`, `Breadcrumbs`, `DocsFooter`, `SearchDialog` wrapped in `<PureformProvider>`.
- **Example & docs apps (`apps/`):**
    1. `apps/docs` — full documentation site for `pureform-docs` itself, based on [`solidjs/templates/solid-v2/fullstack-tanstack`](https://github.com/solidjs/templates/tree/main/solid-v2/fullstack-tanstack) (`@solidjs/vite-plugin` Start mode + `@tanstack/solid-router` + `filesystem-routing` + `@pureform-docs/solid-start/tanstack-router` + `@pureform/bundler/vite`), tailored to this repo's tooling (Omni, Bun catalog, Oxlint, Oxfmt) and latest npm versions.
    2. Minimal end-to-end verification apps for Solid 2 standalone SPA, TanStack Start (React 19), and TanStack Start (Solid 2).
- **Release:** All published packages version together in Hatsu's `core` group (`0.1.0-rc.1` when ready).
