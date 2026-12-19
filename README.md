# pureform-docs

A documentation framework (inspired by Fumadocs) built on [`@pureform-mdx`](https://github.com/pureform-design/pureform-mdx) and [`@pureform`](https://github.com/pureform-design/pureform).

Designed around framework-agnostic core primitives (content collections, page trees, navigation, search indexing, TOC, and metadata) that plug into thin framework and meta-framework adapters.

## Targets

- **Solid 2** (standalone SPA/SSR and Solid Start mode)
- **TanStack Start** (React 19 and Solid 2)

## Packages

| Package                               | Purpose                                                                                                                                               |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@pureform-docs/core`                 | Framework-agnostic source loader, page tree, nav helpers, schemas, built-in search, i18n, and `llms.txt` generators                                   |
| `@pureform-docs/preset`               | Target-agnostic PureForm custom component specs (`docsComponents(helpers, options?)`, `DOCS_COMPONENT_NAMES`) plugged into `pureform({ components })` |
| `@pureform-docs/vite`                 | Vite plugin wrapping `@pureform-mdx/vite` with virtual modules (`source`, `search`, `llms`) and static build emission                                 |
| `@pureform-docs/search-orama`         | Optional Orama search engine adapter                                                                                                                  |
| `@pureform-docs/search-minisearch`    | Optional MiniSearch search engine adapter                                                                                                             |
| `@pureform-docs/solid`                | Solid 2 UI kit (`DocsProvider`, `DocsLayout`, `DocsPage`, `Sidebar`, `PageTree`, `Toc`, `Breadcrumbs`, `SearchDialog`, `DocsFooter`)                  |
| `@pureform-docs/react`                | React 19 UI kit with full parity to `@pureform-docs/solid`                                                                                            |
| `@pureform-docs/solid-start`          | Router-agnostic Solid 2 Start integration (`createSolidStartAdapter`, `createDocsMiddleware`) plus `./tanstack-router` and `./solid-router` subpaths  |
| `@pureform-docs/tanstack-start`       | Shared framework-agnostic TanStack Start route loaders, head builders, and server route handlers                                                      |
| `@pureform-docs/tanstack-start-react` | React TanStack Start entry package (re-exports `@pureform-docs/tanstack-start` + React adapter)                                                       |
| `@pureform-docs/tanstack-start-solid` | Solid 2 TanStack Start entry package (re-exports `@pureform-docs/tanstack-start` + Solid 2 adapter)                                                   |

## Apps

- [`apps/docs`](apps/docs) — PureForm Docs documentation site built on Solid 2 Start + TanStack Router (based on `solidjs/templates/solid-v2/fullstack-tanstack`).
- [`apps/solid-spa`](apps/solid-spa) — Standalone Solid 2 SPA verification app.
- [`apps/tanstack-react`](apps/tanstack-react) — Minimal TanStack Start (React 19) verification app.
- [`apps/tanstack-solid`](apps/tanstack-solid) — Minimal TanStack Start (Solid 2) verification app.

## Development

```sh
bun install
omni projection sync
omni run check
omni run build
omni run test
bun run format
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for check commands and git conventions, and [docs/tooling.md](docs/tooling.md) for workspace tooling and generators.
