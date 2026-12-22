# `@pureform-docs/tanstack-start`

Framework-agnostic TanStack Start server helpers for Pureform Docs:

- `createDocsMiddleware` — request middleware serving search, `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, `/rss.xml`, `/atom.xml`, `<page>.md`, and optional AI/MCP endpoints
- `createDocsApiHandlers` — combined search, `llms.txt`, and `.md` server route handlers
- `createDocsSearchRouteHandlers`, `createDocsLlmsRouteHandlers`, `createDocsMarkdownRouteHandlers`

Pair with `@pureform-docs/tanstack-router-solid` or `@pureform-docs/tanstack-router-react` for TanStack Router adapters, loaders, and head helpers.
