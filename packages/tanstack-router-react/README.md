# `@pureform-docs/tanstack-router-react`

TanStack Router (React) adapter for Pureform Docs.

- `createTanStackRouterReactAdapter()` — React `FrameworkAdapter` backed by `@tanstack/react-router` (`Link`, `useNavigate`, `useRouterState`)
- Re-exports all router helpers from `@pureform-docs/tanstack-router` (`createDocsLoader`, `createDocsHead`, `parseSplatSlug`, `DocsNotFoundError`) and core components from `@pureform-docs/react`

Works with plain `@tanstack/react-router` SPAs and TanStack Start (pair with `@pureform-docs/tanstack-start` for server middleware and route handlers).
