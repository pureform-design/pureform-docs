## [v0.1.0-rc.14] - 2027-01-02

## [v0.1.0-rc.13] - 2027-01-01

## [v0.1.0-rc.12] - 2027-01-01

## [v0.1.0-rc.11] - 2027-01-01

## [v0.1.0-rc.10] - 2026-12-30

## [v0.1.0-rc.9] - 2026-12-30

#### Bug Fixes
- (**solid-web,react-web**) keep custom docs preset components in pureformScanner (#65) - (6950287) - Clarence Delmacio Manuel

## [v0.1.0-rc.8] - 2026-12-30

#### Features
- upgrade @pureform/* to 0.1.0-rc.16 and @pureform-mdx/* to 0.1.0-rc.15 (#63) - (1bb8734) - Clarence Delmacio Manuel

## [v0.1.0-rc.7] - 2026-12-29

#### Features
- upgrade to pureform rc.15, pureform-mdx rc.14, emit usage manifests, and enable pruning (#61) - (49a242d) - Clarence Delmacio Manuel

## [v0.1.0-rc.6] - 2026-12-29

#### Bug Fixes
- (**page-tree**) preserve sidebar scroll across trusted branch clicks (#57) - (e3c9987) - Clarence Delmacio Manuel

#### Features
- add docs page cache, configurable link preload, and non-blocking skeleton transitions (#56) - (ec35d85) - Clarence Delmacio Manuel
- (**ci**) configure cloudflare-pages publisher for docs site (#59) - (342f71d) - Clarence Delmacio Manuel

## [v0.1.0-rc.5] - 2026-12-28

#### Bug Fixes
- (**page-tree**) prevent sidebar scroll jump on branch control click (#54) - (a407ff0) - Clarence Delmacio Manuel

## [v0.1.0-rc.4] - 2026-12-28

#### Bug Fixes
- (**page-tree**) preserve root ref and scroll active item smoothly into view (#52) - (ad4474e) - Clarence Delmacio Manuel

## [v0.1.0-rc.3] - 2026-12-28

#### Features
- (**tree**) auto-expand ancestors and scroll active item into view on navigate (#50) - (c8a18ab) - Clarence Delmacio Manuel

## [v0.1.0-rc.2] - 2026-12-27

## [v0.1.0-rc.1] - 2026-12-27

#### Bug Fixes
- (**docs-footer**) enable interactive prop on pagination cards - (8c015f9) - Clarence Manuel
- (**docs-layout**) default header link to root (/) - (1839efd) - Clarence Manuel
- use exact matching on TanStack Router docs links (#2) - (9d20272) - Clarence Delmacio Manuel
- (**ui**) keep SideSheet mounted so close animation runs - (7357e1e) - Clarence Manuel
- route internal MDX links via adapter.Link and toggle indexed folders on indicator click - (eceeb39) - Clarence Manuel
- (**ui**) default unscrollable TOC progress to 0 and re-measure after layout - (389ab7f) - Clarence Manuel
- (**ui**) show reading progress percentage in mobile TOC SideSheet - (546ecd5) - Clarence Manuel
- (**solid**) memoize CodeTabs items prop to preserve PureformProvider owner on tab change - (9361350) - Clarence Manuel
- (**ui**) reset PageFeedback state when navigating between pages - (4e4032a) - Clarence Manuel
- (**preset,solid,react**) add docsTypeTable recipe and wire TypeTable slots (#22) - (ea76751) - Clarence Delmacio Manuel
- (**ai**) recover from disposed WebLLM engine and serialize model loads (#24) - (fa1321d) - Clarence Delmacio Manuel
- (**core**) add raw property to DocsPage - (0282f4c) - Clarence Manuel
- (**vite**) use latest pureform-mdx packages - (66f2eba) - Clarence Manuel
- (**solid**) resolve Solid 2 reactivity diagnostics and hydration misses (#25) - (aa354fe) - Clarence Delmacio Manuel
- (**docs**) start hero background beam animation smoothly without initial stall (#38) - (9b628b5) - Clarence Delmacio Manuel

#### Features
- (**core**) implement @pureform-docs/core package - (f4ae237) - Clarence Manuel
- (**vite**) implement @pureform-docs/vite plugin - (14dfca7) - Clarence Manuel
- (**search**) implement search-orama and search-minisearch adapters - (1ca02df) - Clarence Manuel
- (**solid**) implement @pureform-docs/solid and solid-spa app - (5668d75) - Clarence Manuel
- (**react**) implement @pureform-docs/react UI kit - (889c228) - Clarence Manuel
- (**solid-start**) implement router-agnostic @pureform-docs/solid-start - (2da92c1) - Clarence Manuel
- (**tanstack-start**) implement tanstack-start, react, and solid adapters - (0f60dab) - Clarence Manuel
- (**docs**) add apps/docs based on solid-v2 fullstack-tanstack template - (3d1d8f7) - Clarence Manuel
- (**styling**) adopt Panda CSS with @pureform-docs/preset-panda - (4706926) - Clarence Manuel
- upgrade PureForm rc.3, target-agnostic preset, TanStack apps, and adapter parity - (d7106d5) - Clarence Manuel
- use shipped Pureform components, Lucide icons, and theme menu across UI kits and apps - (8fa2625) - Clarence Manuel
- enable Shiki syntax highlighting and fix layout, navigation, and styling issues - (76a7ffc) - Clarence Manuel
- upgrade @pureform/* and @pureform-mdx/* to 0.1.0-rc.4 and adopt new features (#1) - (58dc82e) - Clarence Delmacio Manuel
- (**vite**) default framework option to "auto" like @pureform-mdx/vite - (2323ef3) - Clarence Manuel
- auto-generate folder index pages and add MDX prose top padding - (a8f7fed) - Clarence Manuel
- (**ui**) hide single-item breadcrumbs and add responsive TOC scroll indicator - (bdede8c) - Clarence Manuel
- add build-time reading time, git last-updated/edit links, and broken link checker - (dfde6de) - Clarence Manuel
- add sitemap.xml, RSS/Atom feeds, and Satori + ResVG PNG OG image generation - (91b31ca) - Clarence Manuel
- add synced code tabs, page feedback widget, and command palette - (a5dbfe4) - Clarence Manuel
- add versioned docs routing and VersionSelect switcher - (0413c1e) - Clarence Manuel
- add @pureform-docs/typescript and Pureform Table-based TypeTable - (d7d2613) - Clarence Manuel
- add optional LLM integration, Ask Docs AI, and MCP server - (686c372) - Clarence Manuel
- add Chrome Built-in AI client for zero-backend SPA chat - (327f78d) - Clarence Manuel
- expose siteUrl from virtual source and DocsProvider - (b674524) - Clarence Manuel
- refine AskAiClient lifecycle contract and add WebLLM client - (8fd4817) - Clarence Manuel
- (**ai**) add ordered AI fallback resolution, responsive AI trigger, and TextArea - (13ea5ae) - Clarence Manuel
- (**ai**) render AskAiSheet responses as Markdown using MDX components - (284a832) - Clarence Manuel
- (**ai**) autoscroll AskAiSheet messages when already at bottom - (031789f) - Clarence Manuel
- (**ai**) disable Ask button when textarea is empty - (7a7918f) - Clarence Manuel
- (**ai**) support requiredFeatures, default FP32 fallback, and disabled model options - (d7e4e80) - Clarence Manuel
- (**ai**) close AskAiSheet when clicking citation reference links - (8a0e6a9) - Clarence Manuel
- (**ai**) persist selected model to localStorage with default fallback - (41b41be) - Clarence Manuel
- (**docs**) enable build-time prerendering with prerender-crawler - (1989e7f) - Clarence Manuel
- adopt pureform rc.6 features and add skeleton loading states - (3fa3142) - Clarence Manuel
- separate tanstack-router and tanstack-start packages (#23) - (1c7f549) - Clarence Delmacio Manuel
- (**docs**) enhance docs home page with animations and interactive showcase (#29) - (2b3dad0) - Clarence Delmacio Manuel
- (**ui**) add customizable slots and re-exported parts across docs components (#30) - (1d447a1) - Clarence Delmacio Manuel
- redesign PageLlmActions Open dropdown with configurable presets (#31) - (e2cc7bd) - Clarence Delmacio Manuel
- (**docs**) use Pureform primary cutout monogram for brand icon and favicon (#32) - (d45e7e2) - Clarence Delmacio Manuel
- (**docs**) unify home and docs top app bar on Pureform AppBar (#33) - (0fb940a) - Clarence Delmacio Manuel
- add editSource providers and hidden LLM code citations (#35) - (8a5ea27) - Clarence Delmacio Manuel
- (**docs**) refine home page design with Pureform tokens and mobile layout (#36) - (47efe67) - Clarence Delmacio Manuel
- (**search**) add semantic and hybrid search with Transformers.js adapter (#37) - (5e64df8) - Clarence Delmacio Manuel
- [**breaking**] split react/solid packages into base and -web packages (#41) - (99504a7) - Clarence Delmacio Manuel
