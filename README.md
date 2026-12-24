# pureform-docs

A framework-agnostic MDX documentation framework built on [`@pureform-mdx`](https://github.com/pureform-design/pureform-mdx) and [`@pureform`](https://github.com/pureform-design/pureform).

Designed for teams building documentation sites with **Solid 2** (standalone SPA/SSR or Solid Start) or **TanStack Start** (React 19 and Solid 2) on **Vite**. It does not bundle a proprietary bundler or CMS—content lives as local `.mdx`/`.md` files and `meta.json` indexes compiled through Vite.

## Status and support

- **Maturity:** Pre-1.0 (`0.x`, active development alongside Solid 2 and `@pureform` `0.1.0-rc.*`).
- **Supported runtimes:** Vite 6–8, Solid 2, React 19, TanStack Start, Solid Start, Bun 1.3+, Node.js 22+.

## Quickstart

Install the core, Vite plugin, Solid 2 UI kit, and Pureform preset:

```sh
bun add @pureform-docs/core @pureform-docs/vite @pureform-docs/solid @pureform-docs/preset
```

Register `pureformDocs()` before your framework plugin in `vite.config.ts`:

```ts
import { pureformDocs } from "@pureform-docs/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        pureformDocs({
            dir: "content/docs",
            baseUrl: "/docs",
            framework: "solid",
        }),
        solid({ extensions: [".mdx", ".md"] }),
    ],
});
```

For the full end-to-end walkthrough (including Pureform styling, MDX pages, and `⌘K` search), follow the [Getting Started tutorial](apps/docs/content/docs/tutorials/getting-started.mdx).

## Documentation

User documentation lives in [`apps/docs/content/docs/`](apps/docs/content/docs/index.mdx) and is organized by reader need:

- **Tutorials:** [Build your first docs site](apps/docs/content/docs/tutorials/getting-started.mdx)
- **How-to guides:**
    - [Organize pages and navigation](apps/docs/content/docs/how-to/organize-pages-and-navigation.mdx)
    - [Configure full-text search](apps/docs/content/docs/how-to/configure-search.mdx)
    - [Use with Solid Start](apps/docs/content/docs/how-to/use-with-solid-start.mdx)
    - [Use with TanStack Start](apps/docs/content/docs/how-to/use-with-tanstack-start.mdx)
    - [Customize styling, icons, and adapters](apps/docs/content/docs/how-to/customize-styling-and-ui.mdx)
    - [Configure internationalization (i18n)](apps/docs/content/docs/how-to/configure-i18n.mdx)
    - [Serve llms.txt and raw Markdown](apps/docs/content/docs/how-to/serve-llms-txt-and-markdown.mdx)
    - [Add AI chat, LLM actions, and MCP](apps/docs/content/docs/how-to/add-ai-and-mcp.mdx)
- **Reference:**
    - [Configuration and schemas](apps/docs/content/docs/reference/configuration.mdx)
    - [Core API](apps/docs/content/docs/reference/core-api.mdx)
    - [UI components and preset](apps/docs/content/docs/reference/ui-components.mdx)
    - [Framework adapters](apps/docs/content/docs/reference/framework-adapters.mdx)
- **Explanation:** [Architecture and design trade-offs](apps/docs/content/docs/explanation/architecture.mdx)

## Packages

| Package                                | Purpose                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `@pureform-docs/core`                  | Framework-agnostic source loader, page tree, nav helpers, schemas, built-in search, i18n, and `llms.txt` generators                  |
| `@pureform-docs/preset`                | Target-agnostic Pureform custom component specs (`docsComponents`, `DOCS_COMPONENT_NAMES`)                                           |
| `@pureform-docs/vite`                  | Vite plugin wrapping `@pureform-mdx/vite` with virtual modules (`source`, `search`, `llms`) and static build emission                |
| `@pureform-docs/search-orama`          | Optional Orama search engine adapter                                                                                                 |
| `@pureform-docs/search-minisearch`     | Optional MiniSearch search engine adapter                                                                                            |
| `@pureform-docs/search-transformers`   | Optional local Transformers.js semantic and hybrid search adapter (`@huggingface/transformers`)                                      |
| `@pureform-docs/solid`                 | Solid 2 UI kit (`DocsProvider`, `DocsLayout`, `DocsPage`, `Sidebar`, `PageTree`, `Toc`, `Breadcrumbs`, `SearchDialog`, `DocsFooter`) |
| `@pureform-docs/react`                 | React 19 UI kit with full parity to `@pureform-docs/solid`                                                                           |
| `@pureform-docs/solid-start`           | Router-agnostic Solid 2 Start integration plus `./tanstack-router` and `./solid-router` subpaths                                     |
| `@pureform-docs/tanstack-router`       | Shared framework-agnostic TanStack Router route loaders, splat slug parsers, and head builders                                       |
| `@pureform-docs/tanstack-router-react` | React 19 TanStack Router adapter entry package                                                                                       |
| `@pureform-docs/tanstack-router-solid` | Solid 2 TanStack Router adapter entry package                                                                                        |
| `@pureform-docs/tanstack-start`        | Framework-agnostic TanStack Start server middleware and API route handlers (`/api/search`, `/llms.txt`, `*.md`)                      |

## Example Apps

- [`apps/docs`](apps/docs) — Pureform Docs documentation site (Solid 2 Start + TanStack Router + Panda CSS).
- [`apps/solid-spa`](apps/solid-spa) — Standalone Solid 2 SPA verification app.
- [`apps/tanstack-react`](apps/tanstack-react) — Minimal TanStack Start (React 19) verification app.
- [`apps/tanstack-solid`](apps/tanstack-solid) — Minimal TanStack Start (Solid 2) verification app.

## Contributing, Help, and License

- **Issues and questions:** Open an issue on [GitHub Issues](https://github.com/pureform-design/pureform-docs/issues).
- **Contributing:** See [CONTRIBUTING.md](CONTRIBUTING.md) for check commands and git workflow, and [docs/tooling.md](docs/tooling.md) for workspace tooling.
- **License:** MIT.
