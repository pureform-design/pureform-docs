# ADR 0001: v1 Package Architecture, Search Contract, and Pureform Styling

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

`pureform-docs` needs to support Solid 2 (standalone SPA, Solid Start, TanStack Start Solid) and React 19 (TanStack Start React) without duplicating content loading, navigation, search, or styling across frameworks.

## Decisions

1. **Framework-agnostic core + thin UI and meta-framework adapters.**
   All content collections, `meta.json` page-tree construction, navigation helpers, i18n routing, `llms.txt` / `.md` generation, and search indexing live in `@pureform-docs/core`. `@pureform-docs/vite` wraps `@pureform-mdx/vite` and exposes virtual modules (`source`, `search`, `llms`). Solid 2 and React 19 UI kits depend only on a minimal `FrameworkAdapter` interface, while `@pureform-docs/solid-start` and `@pureform-docs/tanstack-start*` adapt router navigation and server handlers.
2. **Target-agnostic Pureform component preset (`@pureform-docs/preset`).**
   Instead of shipping a Panda-CSS-only preset with global `.pf-docs-*` selectors, docs chrome is defined as portable `@pureform/core` component specs (`docsComponents`, `DOCS_COMPONENT_NAMES`) plugged into `pureform({ components })`. This works with both `@pureform/panda-adapter` and `@pureform/css-adapter` and integrates with `<PureformProvider registry={registry}>` and `@pureform/bundler` pruning (`prune: { keep: DOCS_COMPONENT_NAMES }`).
3. **Pluggable `SearchEngine` contract with zero-dep default.**
   `@pureform-docs/core` ships a built-in BM25/prefix search engine and `Request -> Response` server handlers. Optional `@pureform-docs/search-orama` and `@pureform-docs/search-minisearch` packages implement the same contract and share a conformance test suite.
4. **Deferred to post-v1.**
   OpenAPI / TypeDoc / GraphQL schema generators, remote CMS loaders, custom visual themes beyond host `<PureformProvider>` tokens, and a `create-pureform-docs` scaffolding CLI.

## Consequences

- Adding a new framework or router requires only a small adapter package rather than re-implementing content or search logic.
- Apps using `@pureform/bundler` with `@pureform-docs/preset` must allow `@pureform-docs/preset` in `pureform.codegen.ts` (`imports.allow`) and preserve `DOCS_COMPONENT_NAMES` in `prune.keep`.
