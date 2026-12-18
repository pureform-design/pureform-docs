# Plan: pureform-docs v1 Implementation

Design reference: [docs/design/architecture.md](../design/architecture.md)

## Assessment

- **Kind:** New project
- **Risk tier:** High (public package contracts, Vite virtual-module build pipeline, SSR/hydration across Solid 2, Solid Start, and TanStack Start React/Solid)
- **Four questions:**
    1. _How much changes:_ Green-field creation of 10 workspace packages (`core`, `vite`, `search-orama`, `search-minisearch`, `solid`, `react`, `solid-start`, `tanstack-start`, `tanstack-start-react`, `tanstack-start-solid`) plus verification apps.
    2. _How much is unknown:_ Moderate — Solid 2 + Solid Start SSR with `@pureform/solid` & `@pureform-mdx/solid`, and TanStack Start (React & Solid v2) Vite plugin ordering with `@pureform-docs/vite` virtual modules.
    3. _How hard to undo:_ Low while pre-`0.1.0` (unreleased), High once published as public contracts.
    4. _Collaborators & time:_ Multi-step implementation, structured so each milestone is independently reviewable and verifiable.
- **Main unknowns:**
    1. Vite plugin ordering between `@pureform-docs/vite` (virtual modules + `@pureform-mdx/vite`), `@solidjs/vite-plugin`, `@solidjs/start`, and `@tanstack/*-start` plugins.
    2. Solid 2 reactivity & SSR hydration behavior for `DocsProvider`, `PageTree`, and `Toc` scrollspy under Solid Start and TanStack Start Solid.
- **Chosen next step:** Step 1 — scaffold and build `@pureform-docs/core` + `@pureform-docs/vite` + a thin end-to-end Solid 2 spike to validate the virtual module + MDX + Pureform pipeline before scaling out all UI components and adapters.
- **What would make us move up a kind:** Already at the highest kind (`New project`) and highest risk tier (`High`).

---

## Goal & Definition of Done

Deliver v1 of `pureform-docs`: a Fumadocs-inspired documentation framework built on `@pureform` and `@pureform-mdx` with:

- Framework-agnostic core (`@pureform-docs/core`) and Vite content plugin (`@pureform-docs/vite`).
- Pluggable search contract with built-in zero-dep engine + `@pureform-docs/search-orama` and `@pureform-docs/search-minisearch`.
- Full docs UI kits for Solid 2 (`@pureform-docs/solid`) and React 19 (`@pureform-docs/react`) consuming host `<PureformProvider>`.
- Dedicated meta-framework adapters for Solid Start (`@pureform-docs/solid-start`) and TanStack Start (`@pureform-docs/tanstack-start` shared agnostic layer + `@pureform-docs/tanstack-start-react` and `@pureform-docs/tanstack-start-solid` entry packages re-exporting it), plus standalone Solid 2 (non-Start).
- Worked example fixture (`docs/design/architecture.md#4-worked-example-definition-of-done-target`) passing across all layers, with `omni run check`, `omni run build`, `omni run test`, `bun run format:check`, `hatsu config check`, and `hatsu ci check` all green.

## Scope

### In v1

- `meta.json` page-tree construction (`pages`, `...`, `!exclude`, `---Separator---`, `[External](url)`, `root` tabs, `defaultOpen`, `icon`).
- Source loader, frontmatter validation, slug resolution, breadcrumbs, prev/next neighbour, i18n locale routing & fallback.
- `llms.txt` generation and per-page `.md` endpoints (via `@pureform-mdx/core` markdown downgrade).
- `SearchEngine` contract + built-in engine + `@pureform-docs/search-orama` + `@pureform-docs/search-minisearch` + static & server `Request -> Response` handlers.
- `@pureform-docs/vite` plugin composing `@pureform-mdx/vite`, virtual modules, HMR, static asset emission.
- `@pureform-docs/solid` and `@pureform-docs/react` UI components (`DocsProvider`, `DocsLayout`, `DocsPage`, `Sidebar`, `PageTree`, `Toc`, `Breadcrumbs`, `DocsFooter`, `SearchDialog`, `ThemeToggle`, `LocaleSelect`).
- `@pureform-docs/solid-start`, `@pureform-docs/tanstack-start`, `@pureform-docs/tanstack-start-react`, and `@pureform-docs/tanstack-start-solid` adapters + minimal verification apps.
- `apps/docs` documentation site based on [`solidjs/templates/solid-v2/fullstack-tanstack`](https://github.com/solidjs/templates/tree/main/solid-v2/fullstack-tanstack), tailored to this repo's tooling (Omni, Bun catalog, Oxlint, Oxfmt) and latest package versions.

### Out of v1 (deferred)

- OpenAPI / TypeDoc / GraphQL schema auto-generators.
- Remote CMS / GitHub API content loaders (only filesystem/Vite source in v1; `DocsSource` contract supports adding them later).
- Custom visual themes beyond host `<PureformProvider>` tokens.
- CLI scaffolding tool (`create-pureform-docs`).

---

## Assumptions & Open Questions

- **Assumed:** `@pureform/*` (`0.1.0-rc.2`) and `@pureform-mdx/*` (`0.1.0-rc.2`) are installable from npm via `bun install` (verified in `pureform-mdx/package.json`).
- **Settled design choices:**
    - **Config:** Support both inline `pureformDocs({ dir, ... })` in `vite.config.ts` and Fumadocs-style `docs.config.ts` (`defineDocsConfig(...)`).
    - **Icons:** `icon?: string` in core; host supplies `iconResolver` on `<DocsProvider>` / `<DocsLayout>`.
    - **Solid 2 Start & TanStack Start versions:** Inspect npm before Steps 6–7 and pick the latest stable or RC release supporting Solid v2.
- **Blocking open questions:** None. All architectural decisions are settled.

---

## Impact

- **New workspace packages:** `packages/{core,vite,search-orama,search-minisearch,solid,react,solid-start,tanstack-start,tanstack-start-react,tanstack-start-solid}`
- **Verification & docs apps:** `apps/docs` (real docs site based on `solidjs/templates/solid-v2/fullstack-tanstack`), plus minimal verification apps `apps/{solid-spa,tanstack-react,tanstack-solid}` (private, not published)
- **Root config updates:** `package.json` (catalog additions for Orama, MiniSearch, Solid Start, TanStack Start), `hatsu.config.ts` + `hatsu.config.lock.json` + `.github/workflows/*` (auto-updated via `ts-package` generator + `hatsu config resolve/sync` + `hatsu ci generate --write`).
- **Docs updates:** `README.md`, `CONTRIBUTING.md`, `docs/tooling.md`, `docs/patterns/`.

---

## Ordered Steps

Each step delivers a working, verifiable outcome and is safe to stop after.

| Step                                                                                                                                                            | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                              | Depends on    | Verification                                                                                                                                                                                                                                                                       | Undo                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **1. Core package (`@pureform-docs/core`)**                                                                                                                     | Scaffold via `ts-package` generator. Implement `meta.json` schema & page-tree builder, `createDocsSource`, navigation helpers (`findBreadcrumbs`, `findNeighbour`, `getSidebarTabs`), i18n resolver, `llms.txt` builder, `FrameworkAdapter` types, `SearchEngine` contract, built-in BM25/prefix search engine, and static/server handlers. Include the worked-example fixture tests covering happy path, complexities, and edge cases.              | None          | `omni run build -p @pureform-docs/core && omni run test -p @pureform-docs/core && bun x oxlint packages/core`                                                                                                                                                                      | Remove `packages/core` and revert `hatsu.config.ts` entries                       |
| **2. Vite plugin (`@pureform-docs/vite`)**                                                                                                                      | Scaffold via `ts-package`. Implement `pureformDocs()` composing `pureformMdx()`, filesystem discovery of `.mdx` + `meta.json`, virtual modules (`source`, `search`, `llms`), HMR invalidation on file/meta changes, and static build emission (`llms.txt`, `.md`, search index JSON). Integration tests against temp-dir worked example fixture.                                                                                                     | Step 1        | `omni run build -p @pureform-docs/vite && omni run test -p @pureform-docs/vite && bun x oxlint packages/vite`                                                                                                                                                                      | Remove `packages/vite` and revert `hatsu.config.ts` entries                       |
| **3. Search adapter packages (`@pureform-docs/search-orama`, `@pureform-docs/search-minisearch`)**                                                              | Scaffold both packages. Implement `SearchEngine` adapters for Orama and MiniSearch. Run a shared `SearchEngine` conformance test suite against Builtin, Orama, and MiniSearch (indexing, scoring, locale/tag filtering, serialization round-trip).                                                                                                                                                                                                   | Step 1        | `omni run build -p @pureform-docs/search-orama -p @pureform-docs/search-minisearch && omni run test -p @pureform-docs/search-orama -p @pureform-docs/search-minisearch`                                                                                                            | Remove both packages and revert `hatsu.config.ts` / `package.json` catalog        |
| **4. Solid 2 UI kit + standalone SPA slice (`@pureform-docs/solid` + `apps/solid-spa`)**                                                                        | Scaffold `@pureform-docs/solid`. Implement `DocsProvider`, standalone browser/hash `FrameworkAdapter`, `DocsLayout`, `DocsPage`, `Sidebar`, `PageTree`, `Toc` (scrollspy), `Breadcrumbs`, `DocsFooter`, `SearchDialog`, `ThemeToggle`, `LocaleSelect` using `@pureform/solid` + `@pureform-mdx/solid`. Build `apps/solid-spa` using the worked-example fixture to validate the full end-to-end Vite + MDX + Pureform + Static Search slice early.    | Steps 1, 2    | `omni run build && omni run test -p @pureform-docs/solid && bun x oxlint packages/solid apps/solid-spa`                                                                                                                                                                            | Remove `packages/solid` and `apps/solid-spa`, revert `hatsu.config.ts`            |
| **5. React 19 UI kit (`@pureform-docs/react`)**                                                                                                                 | Scaffold `@pureform-docs/react`. Implement exact parity with `@pureform-docs/solid` using `@pureform/react` + `@pureform-mdx/react` (with `"use client"` boundaries and SSR-safe hooks). Add component test suite mirroring `@pureform-docs/solid`.                                                                                                                                                                                                  | Steps 1, 2, 4 | `omni run build -p @pureform-docs/react && omni run test -p @pureform-docs/react && bun x oxlint packages/react`                                                                                                                                                                   | Remove `packages/react`, revert `hatsu.config.ts`                                 |
| **6. Solid Start adapter (`@pureform-docs/solid-start`)**                                                                                                       | Implement router-agnostic Solid v2 Start mode (`@solidjs/vite-plugin` `start: { ... }` + `filesystem-routing`) root entrypoint (`createSolidStartAdapter`, `<SolidStartDocsProvider adapter={...}>`, `resolveSolidStartPage`, API handlers for `/api/search`, `/llms.txt`, `/*.md`) plus optional router subpaths (`./tanstack-router`, `./solid-router`).                                                                                           | Steps 2, 4    | `omni run build -p @pureform-docs/solid-start && omni run test -p @pureform-docs/solid-start`                                                                                                                                                                                      | Remove `packages/solid-start`, revert `hatsu.config.ts`                           |
| **7. TanStack Start adapters (`@pureform-docs/tanstack-start`, `tanstack-start-react`, `tanstack-start-solid` + `apps/tanstack-react`, `apps/tanstack-solid`)** | Inspect latest npm versions supporting React 19 and Solid v2. Build shared framework-agnostic `@pureform-docs/tanstack-start` (loader helpers, server route handlers for `/api/search`, `/llms.txt`, `/*.md`). Build `@pureform-docs/tanstack-start-react` and `@pureform-docs/tanstack-start-solid` (`TanStackDocsProvider` + full re-export of `@pureform-docs/tanstack-start`). Verify Vite plugin ordering & SSR hydration in both minimal apps. | Steps 2, 4, 5 | `omni run build -p @pureform-docs/tanstack-start -p @pureform-docs/tanstack-start-react -p @pureform-docs/tanstack-start-solid && omni run test -p @pureform-docs/tanstack-start -p @pureform-docs/tanstack-start-react -p @pureform-docs/tanstack-start-solid` + SSR build checks | Remove `packages/tanstack-start*` and `apps/tanstack-*`, revert `hatsu.config.ts` |
| **8. Documentation site (`apps/docs`)**                                                                                                                         | Build `apps/docs` based on `solidjs/templates/solid-v2/fullstack-tanstack` (`@solidjs/vite-plugin` Start mode + `@tanstack/solid-router` + `filesystem-routing` + `@pureform-docs/vite` + `@pureform-docs/solid-start/tanstack-router` + `@pureform/bundler/vite`), tailored to this repo's tooling (Omni, Bun catalog, Oxlint, Oxfmt) with latest npm package versions, documenting `pureform-docs` itself.                                         | Steps 2, 4, 6 | `omni run build -p @pureform-docs/docs && omni run test -p @pureform-docs/docs` + SSR build & lint check                                                                                                                                                                           | Remove `apps/docs`                                                                |
| **9. Integration, Hatsu sync & documentation distillation**                                                                                                     | Run full workspace checks (`omni run check`, `omni run build`, `omni run test`, `bun run format:check`, `hatsu config resolve/sync/check`, `hatsu ci generate --write`, `hatsu ci check`). Record durable patterns in `docs/patterns/`, update `README.md` and `CONTRIBUTING.md`, and distill/retire this plan.                                                                                                                                      | Steps 1–8     | All CI checks green locally                                                                                                                                                                                                                                                        | Standard git revert of doc/config polish                                          |

---

## Risks & Mitigations

| Risk                                                                                                                                            | Likelihood | Impact | Mitigation                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vite plugin ordering conflicts** between `@pureform-docs/vite` (`@pureform-mdx/vite`), Solid 2 JSX transform, Solid Start, and TanStack Start | Medium     | High   | Test standalone Solid 2 in Step 4 and SSR meta-frameworks in Steps 6–7 with dedicated minimal apps; expose explicit `enforce` / plugin-array ordering guidance.               |
| **Solid 2 + TanStack Start Solid compatibility** (Solid 2 is newer; `@tanstack/solid-start` version compatibility)                              | Medium     | High   | Check npm versions and run a minimal spike at the start of Step 7; if upstream lacks Solid 2 support, document exact constraint and stop to ask before hacking around it.     |
| **SSR hydration mismatches** in `Toc` scrollspy, `ThemeToggle`, or `SearchDialog`                                                               | Medium     | Medium | Guard all DOM/browser APIs inside `onMount` / `useEffect`; test SSR render in Steps 6–7.                                                                                      |
| **Solid vs React UI drift**                                                                                                                     | Low        | Medium | Build `@pureform-docs/solid` first (Step 4), mirror component APIs and test cases 1:1 in `@pureform-docs/react` (Step 5), and keep all non-UI logic in `@pureform-docs/core`. |

---

## Status

- [x] Workspace bootstrapped (`omni`, projections, config packages, Hatsu, CI)
- [x] Design doc written ([docs/design/architecture.md](../design/architecture.md))
- [x] Step 1: `@pureform-docs/core`
- [x] Step 2: `@pureform-docs/vite`
- [x] Step 3: `@pureform-docs/search-orama` & `@pureform-docs/search-minisearch`
- [ ] Step 4: `@pureform-docs/solid` + `apps/solid-spa`
- [ ] Step 5: `@pureform-docs/react`
- [ ] Step 6: `@pureform-docs/solid-start`
- [ ] Step 7: `@pureform-docs/tanstack-start`, `@pureform-docs/tanstack-start-react`, `@pureform-docs/tanstack-start-solid` + `apps/tanstack-react` & `apps/tanstack-solid`
- [ ] Step 8: `apps/docs` (based on `solidjs/templates/solid-v2/fullstack-tanstack`)
- [ ] Step 9: Integration, Hatsu sync & docs distillation
