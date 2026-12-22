# `@pureform-docs/tanstack-router`

Framework-agnostic TanStack Router helpers for Pureform Docs:

- `parseSplatSlug` — normalize TanStack Router `_splat` params into slug segments
- `createDocsLoader` — serializable route loader with neighbours and breadcrumbs
- `createDocsHead` — TanStack Router `head()` metadata helper (title, description, Open Graph, Twitter cards)
- `DocsNotFoundError` — 404 error thrown when a docs page does not exist

Pair with `@pureform-docs/tanstack-router-solid` or `@pureform-docs/tanstack-router-react` for framework adapters, and `@pureform-docs/tanstack-start` for TanStack Start server middleware and route handlers.
