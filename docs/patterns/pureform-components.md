# Pureform Components & Cross-Framework Reuse

## Check existing components in order: `@pureform-mdx` → `@pureform` → custom

Before building a new UI primitive or writing raw HTML controls (`<button>`, `<select>`, `<textarea>`, `<table>`, custom tablists, callouts, modals), check what is already provided upstream:

1. **Check `@pureform-mdx/{react,solid}` and `@pureform-mdx/core` for MDX & docs content primitives**
    - `@pureform-mdx/{react,solid}` already ships Pureform-backed docs/MDX components: `MdxTabs` / `MdxTab` (`Tabs`), `CodeBlock`, `Callout`, `CardGroup` / `DocCard`, `MdxAccordion` / `MdxAccordionItem` (`Accordion`), `MdxStepper` / `MdxStepperStep` (`Stepper`), `Steps` / `Step`, `Badge`, and `Chip`.
    - `@pureform-mdx/core` also ships matching rehype plugins (`rehypeCodeTabs`, `rehypeAlerts`, `rehypeDetailsAccordion`, `rehypeCodeMeta`, `rehypeHeadingSlugs`, `rehypeMdxToc`, `rehypeRelativeLinks`).
    - Prefer these directly for standard MDX content instead of re-creating them in `pureform-docs`. Only wrap `@pureform/*` directly when you need docs-shell behavior that `@pureform-mdx` does not expose (for example, `CodeTabs` adds controlled `groupId` cross-page persistence on top of `@pureform/*/tabs`, whereas `MdxTabs` is uncontrolled).

2. **Check `@pureform/{react,solid}` for general UI primitives and customize them**
    - Pureform components are designed to be customized rather than rewritten:
        - **Compound parts** let you control layout and markup while keeping Zag-backed accessibility, keyboard navigation, and state management (`Tabs.Root` / `Tabs.List` / `Tabs.Tab` / `Tabs.Content`, `Table.Root` / `Table.Header` / `Table.Body` / `Table.Row` / `Table.Cell`, `Dialog.Root`, `SideSheet`, etc.).
        - **Variants, typography, and `as` polymorphism** cover most presentation needs without custom wrappers (e.g., `<Text as="p" textStyle="labelLarge">`, `<Button variant="outlined">`).
        - **Styling customization** works through `className` / `class`, `slotProps`, `unstyled`, and overriding or extending component specs in `pureform.config.ts`.

Existing examples in `pureform-docs`:

- `CodeTabs` (`packages/{react,solid}/src/components/CodeTabs.tsx`) — composes `@pureform/*/tabs` (`Tabs.Root`, `Tabs.List`, `Tabs.Tab`, `Tabs.Content`) to add synced `groupId` persistence on top of Pureform's `Tabs` (use `@pureform-mdx`'s `MdxTabs` / `rehypeCodeTabs` when unsynced MDX tabs are sufficient).
- `PageFeedback` (`packages/{react,solid}/src/components/PageFeedback.tsx`) — composes `@pureform/*/textarea` (`Textarea`), `@pureform/*/button` (`Button`), and `@pureform/*/text` (`Text`).
- `TypeTable` (`packages/{react,solid}/src/components/TypeTable.tsx`) — composes `@pureform/*/table` (`Table.Root`, `Table.Header`, `Table.Body`, `Table.Row`, `Table.Cell`) and `@pureform/*/text` (`Text`).
- `Controls` (`packages/{react,solid}/src/components/Controls.tsx`) — composes `@pureform/*/button` (`Button`) and `@pureform/*/native-select` (`NativeSelect`).

## Building docs-specific components the Pureform way

When a component is genuinely docs-specific and Pureform has no built-in equivalent (e.g., `DocsLayout`, `Sidebar`, `Toc`, `PageTree`, `PageFeedback` workflow, `CodeTabs` group persistence, `TypeTable` normalization), structure it the same way Pureform builds its own components so logic is shared across React and Solid:

1. **Framework-agnostic logic in `@pureform-docs/core`**
    - Put state helpers, persistence, normalization, filtering, and keyboard/routing logic in `packages/core/src/*` (for example: `preferences.ts` for synced tab groups and theme storage, `command-palette.ts` for action filtering, `type-table.ts` for prop normalization).
    - Never duplicate non-trivial behavior separately in `@pureform-docs/react` and `@pureform-docs/solid`.
2. **Target-agnostic styling specs in `@pureform-docs/preset`**
    - Author slot specs with `@pureform/core`'s `defineSlotComponent` / `defineComponent` and `@pureform/preset`'s `ComponentHelpers` in `packages/preset/src/index.ts`, and include the component name in `DOCS_COMPONENT_NAMES` (see [pureform-styling.md](pureform-styling.md)).
3. **Thin, 1:1 parity framework bindings in `@pureform-docs/react` and `@pureform-docs/solid`**
    - Each framework package only binds `@pureform-docs/core` logic to React hooks or Solid signals, renders inner controls with Pureform built-ins, and consumes preset classes via `useDocsSlots` / `useDocsClass`.

## Testing & app configuration checklist

- **Test registries:** Register the exact Pureform anatomy key for every built-in used in `createTestRegistry()` in `packages/react/src/react.spec.tsx` and `packages/solid/src/solid.spec.tsx` (for example: `tabs`, `plainTextarea`, `dataTable`, `button`, `text`, `nativeSelect`, `dialog`).
- **App presets:** Keep `...defaults` spread in every app's `pureform.config.ts` so built-in Pureform components used by `@pureform-docs/{react,solid}` are always generated.
