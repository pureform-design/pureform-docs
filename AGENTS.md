# AGENTS.md

Follow the engineering guidelines in `docs/guidelines/` (projected via `omni`; do not hand-edit files inside `docs/guidelines/`).

## Repository docs

- Checks and git workflow: [CONTRIBUTING.md](CONTRIBUTING.md)
- Toolchain, task runner, and generators: [docs/tooling.md](docs/tooling.md)
- Established code patterns: [docs/patterns/README.md](docs/patterns/README.md)

## Artifacts

- **Plans:** `docs/plans/<short-slug>.md` (create folder on first use; delete plan when work completes after moving durable decisions to a decision record, comment, or doc).
- **Design docs:** `docs/design/<short-slug>.md` (create folder on first use).
- **Decision records:** `docs/decisions/<short-slug>.md` (create folder on first use; supersede with a new record rather than editing old ones).
- **Assessments:** Include at the top of the plan, or in the change description for small work (no separate file).
- **User docs:** `docs/` (kept separate from `docs/guidelines/`) and `README.md`.

## Agent rules

- Commit, push, open PRs, or publish only when explicitly asked; never change branch protections, remotes, or git config.
- Never edit generated or projected files (`dist/`, `.pureform/`, `docs/guidelines/`, `.agents/skills/`).
- Run checks using the non-interactive commands listed in [CONTRIBUTING.md](CONTRIBUTING.md).
- Update `CONTRIBUTING.md`, `docs/tooling.md`, and `docs/patterns/` in the same change whenever you alter check commands, tooling, patterns, or the git workflow they describe.
