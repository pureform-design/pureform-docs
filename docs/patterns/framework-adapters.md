# Framework Adapters & Vite Plugin Ordering

## Layered package boundaries

- **`@pureform-docs/core`**: Pure TypeScript, zero UI framework imports. Owns `meta.json` page trees, `createDocsSource`, navigation helpers (`findBreadcrumbs`, `findNeighbour`, `getSidebarTabs`), i18n, `llms.txt`/markdown handlers, `SearchEngine` contract, and built-in search.
- **`@pureform-docs/vite`**: Content discovery, `@pureform-mdx/vite` composition, virtual modules (`virtual:pureform-docs/{source,search,llms}`), HMR, and static build emission.
- **UI kits (`@pureform-docs/solid`, `@pureform-docs/react`)**: Consume a `FrameworkAdapter` (`usePathname`, `useNavigate`, `Link`) via `<DocsProvider>` and render docs chrome with 1:1 component parity.
- **Router & meta-framework adapters**: Core TanStack Router helpers (`parseSplatSlug`, `createDocsLoader`, `createDocsHead`, `DocsNotFoundError`) live in `@pureform-docs/tanstack-router`, re-exported by thin router adapter packages (`@pureform-docs/tanstack-router-react`, `@pureform-docs/tanstack-router-solid`) that supply `@tanstack/react-router` / `@tanstack/solid-router` bindings. Server-side TanStack Start helpers live in `@pureform-docs/tanstack-start`, and Solid Start helpers live in `@pureform-docs/solid-start`. Both `@pureform-docs/solid-start` and `@pureform-docs/tanstack-start` expose global request middleware (`createDocsMiddleware`) and per-route HTTP handler factories (`createDocsSearchRouteHandlers`, `createDocsLlmsRouteHandlers`, `createDocsMarkdownRouteHandlers`, `createDocsApiHandlers`) for `/api/search`, `/llms.txt`, `/llms-full.txt`, and `*.md`.

## Vite plugin ordering

Always register `pureformDocs()` **before** meta-framework and JSX transform plugins:

- **Solid 2 (SPA / Solid Start / TanStack Start Solid):**
  `[pureformDocs({ dir, baseUrl, framework: "solid" }), tanstackStart(), solid({ extensions: [".mdx", ".md"] })]`
  Passing `extensions: [".mdx", ".md"]` to `@solidjs/vite-plugin` is required so compiled MDX JSX is transformed by Solid.
- **React 19 (TanStack Start React):**
  `[pureformDocs({ dir, baseUrl, framework: "react" }), tanstackStart(), react()]`

## TypeScript strictness (`exactOptionalPropertyTypes`)

The workspace enables `exactOptionalPropertyTypes: true` via `@pureform-docs/tsconfig`. Public props and helper input shapes that callers may pass optional values into (such as `DocsPageProps` or `createDocsLoader`'s `{ readonly _splat?: string | undefined }`) must explicitly include `| undefined`.
