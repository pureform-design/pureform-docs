# Contributing to pureform-docs

> **Keeping this up to date:** This file describes how this repository works today. Update it in the same PR whenever you change a check command, git convention, or hook — fix or remove stale entries rather than leaving them.

## Checks

Run checks from the repository root. `omni` caches task outputs and executes workspace dependencies in topological order.

| Command                                                   | Area                                                                     | Slow | CI-only |
| --------------------------------------------------------- | ------------------------------------------------------------------------ | ---- | ------- |
| `omni run build`                                          | Build all workspace packages and apps with Vite + `unplugin-dts`         | No   | No      |
| `omni run test`                                           | Run Vitest unit/component suites + TypeScript typecheck across packages  | No   | No      |
| `omni run test -p <package>`                              | Scoped tests for one workspace package (e.g. `@pureform-docs/core`)      | No   | No      |
| `omni run check:lint` / `bun x oxlint packages`           | Type-aware Oxlint (`typeAware: true`, `typeCheck: true`)                 | No   | No      |
| `bun run format:check`                                    | Verify Oxfmt formatting (`bun run format` to apply)                      | No   | No      |
| `node "$(realpath node_modules/.bin/hatsu)" config check` | Verify `hatsu.config.lock.json` and `cliff.toml` match `hatsu.config.ts` | No   | No      |
| `node "$(realpath node_modules/.bin/hatsu)" ci check`     | Verify generated GitHub Actions workflows match `hatsu.config.ts`        | No   | No      |

## Git workflow

- **Default branch:** `main`.
- **Commit messages:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, etc.), enforced locally by Hatsu's `.git/hooks/commit-msg` hook (install after cloning with `bun run hooks:install`).
- **Branching & PRs (proposed default):** Work on short-lived branches named `<type>/<short-slug>`, open a PR for changes, require passing checks before merge, squash-merge to keep history linear, and delete merged branches.
- **Safety:** Never force-push `main`, rewrite published history, skip hooks (`--no-verify`), or commit secrets. Use `--force-with-lease` only on your own feature branch.
- **Releases:** Managed by Hatsu (`hatsu.config.ts`) + `git-cliff` (`cliff.toml`). Core packages version and release together in the `core` group.

### Suggested GitHub admin settings (for repo owners to configure)

- Protect `main` (require PRs, disallow force pushes and branch deletion).
- Require status checks (`CI Passed`, `verify`) and at least one review before merging.
- Enable secret scanning and push protection.
