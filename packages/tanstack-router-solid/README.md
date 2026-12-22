# `@pureform-docs/tanstack-router-solid`

TanStack Router (Solid 2) adapter for Pureform Docs.

- `createTanStackRouterSolidAdapter()` — Solid `FrameworkAdapter` backed by `@tanstack/solid-router` (`Link`, `useLocation`, `useNavigate`)
- Re-exports all router helpers from `@pureform-docs/tanstack-router` (`createDocsLoader`, `createDocsHead`, `parseSplatSlug`, `DocsNotFoundError`) and core components from `@pureform-docs/solid`

Works with plain `@tanstack/solid-router` SPAs, SolidStart + TanStack Router, and TanStack Start (pair with `@pureform-docs/tanstack-start` for server middleware and route handlers).
