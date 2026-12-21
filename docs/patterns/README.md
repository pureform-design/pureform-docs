# Patterns

Established codebase conventions for `pureform-docs`.

- [Pureform components & cross-framework reuse](pureform-components.md) — Checking `@pureform-mdx` and `@pureform` built-in components first, customizing them as needed, and following Pureform's architecture (`@pureform-docs/core` + `@pureform-docs/preset` + thin React/Solid bindings) for docs-specific components.
- [Pureform styling & presets](pureform-styling.md) — Target-agnostic `@pureform-docs/preset` component specs, `pureform.codegen.ts` allow/prune rules, and UI kit registry consumption (`useDocsSlots`, `useDocsClass`).
- [Framework adapters & Vite plugin ordering](framework-adapters.md) — Agnostic core + thin framework/router adapters, Vite plugin ordering, and `exactOptionalPropertyTypes` conventions.
