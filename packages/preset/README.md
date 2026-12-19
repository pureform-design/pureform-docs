# @pureform-docs/preset

Target-agnostic [Pureform](https://github.com/pureform-design/pureform) custom component specs for
`@pureform-docs/solid` and `@pureform-docs/react`.

Plug `docsComponents` into `pureform({ components })` in your `pureform.config.ts` so every
Pureform adapter (`@pureform/panda-adapter`, `@pureform/css-adapter`, `@pureform/tailwind-adapter`)
and `@pureform/bundler` generates slot recipes, `staticCss`, pruning, and class factories
automatically.

## Usage

```ts
// pureform.config.ts
import { docsComponents } from "@pureform-docs/preset";
import { pureform } from "@pureform/preset";

export default pureform({
    components: ({ defaults, helpers }) => ({
        ...defaults,
        ...docsComponents(helpers),
    }),
});
```

```ts
// pureform.codegen.ts
import { DOCS_COMPONENT_NAMES } from "@pureform-docs/preset";
import type { PureformPluginOptions } from "@pureform/bundler";
import type { PandaCodegenOptions } from "@pureform/panda-adapter/codegen";

export const codegen = {
    target: "panda",
    options: { prefix: "pf" },
    imports: { allow: ["@pureform-docs/preset"] },
    prune: { keep: DOCS_COMPONENT_NAMES },
} satisfies PureformPluginOptions<PandaCodegenOptions>;
```

Customize layout dimensions via options:

```ts
docsComponents(helpers, {
    sidebarWidth: "18rem",
    tocWidth: "15rem",
    headerHeight: "3.5rem",
    maxWidth: "76rem",
});
```

## Components

- `docsLayout`: `root`, `header`, `headerBrand`, `headerTitle`, `headerActions`, `searchTrigger`, `body`, `main`
- `docsSidebar`: `root`, `tabs`, `tab`
- `docsPageTree`: `root`, `separator`, `link`, `folderRow`, `folderTrigger`, `folderToggle`
- `docsPage`: `root`, `article`, `header`, `title`, `description`, `prose`
- `docsBreadcrumbs`: `root`, `link`, `current`, `separator`
- `docsToc`: `root`, `title`, `list`, `link`
- `docsFooter`: `root`, `card`, `cardNext`, `label`, `title`
- `docsControl`: single-slot control styling for `ThemeToggle` and `LocaleSelect`
- `docsSearchDialog`: `backdrop`, `panel`, `input`, `results`, `empty`, `item`, `itemTitle`, `itemSnippet`

## Tasks

Run with omni, for example `omni run test -p @pureform-docs/preset`:

| Task        | What it does                     |
| ----------- | -------------------------------- |
| `build`     | Vite library build into `dist/`. |
| `check`     | Format, lint, and type checks.   |
| `test:unit` | Unit tests: `src/**/*.spec.*`.   |
