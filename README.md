# pureform-docs

A documentation framework (inspired by Fumadocs) built on [`@pureform-mdx`](https://github.com/pureform-design/pureform-mdx) and [`@pureform`](https://github.com/pureform-design/pureform).

Designed around framework-agnostic core primitives (content collections, page trees, navigation, search indexing, TOC, and metadata) that plug into thin framework and meta-framework adapters.

## Targets

- **Solid 2** (standalone SPA/SSR and Solid Start mode)
- **TanStack Start** (React 19 and Solid 2)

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
