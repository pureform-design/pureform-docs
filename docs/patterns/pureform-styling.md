# Pureform Styling & Presets

## Target-agnostic component specs (`@pureform-docs/preset`)

All docs UI components are authored with `@pureform/core`'s `defineSlotComponent`/`defineComponent` and `@pureform/preset`'s contextual `ComponentHelpers` (`helpers.componentTokens`, `helpers.sys`, `helpers.on`, `helpers.spacing`, `helpers.radius`, `helpers.textStyle`, `helpers.zIndex`) in `packages/preset/src/index.ts`, then exposed via `docsComponents(helpers, options?)` and `DOCS_COMPONENT_NAMES`.

- Use only portable `StyleMap` properties (e.g. `paddingBlockStart`/`End`, `paddingInlineStart`/`End`, `marginInlineStart`/`End`, `flexGrow`, `overflow`, `borderStyle` paired with single-side border widths/colors) so specs compile cleanly with both `@pureform/panda-adapter` and `@pureform/css-adapter`.
- Keep layout dimension overrides (`sidebarWidth`, `tocWidth`, `headerHeight`, `maxWidth`) as component tokens so hosts can customize them either via `docsComponents(helpers, options)` or CSS custom properties (`--pf-components-docsSidebar-width`, etc.).

## App configuration (`pureform.config.ts` & `pureform.codegen.ts`)

Apps plug docs components into `pureform({ components })`:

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

Because `@pureform/generate` guards non-`@pureform/*` imports and `@pureform/bundler` prunes components not statically referenced in app source, `pureform.codegen.ts` must allow `@pureform-docs/preset` and keep `DOCS_COMPONENT_NAMES`:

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

## UI kit registry consumption (`@pureform-docs/solid` & `@pureform-docs/react`)

UI components look up generated classes through `useDocsSlots(name, fallbacks)` and `useDocsClass(name, fallback)` in `packages/{solid,react}/src/styling.ts`:

- Query `registry.has(name)` and `registry.entry(name)` from `usePureform().registry`.
- Extract `.class` from `@pureform/styling-web`'s `SlotClasses` (`{ readonly class: string; readonly style?: TokenStyle }`), including `.root.class` for single-slot `defineComponent` entries (`docsControl`).
- Always merge generated classes with `pf-docs-*` fallback class names so components remain usable when rendered without `<PureformProvider>` or without `docsComponents()`.
