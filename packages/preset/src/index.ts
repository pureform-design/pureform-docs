import { defineComponent, defineSlotComponent } from "@pureform/core";
import type { StyleMap } from "@pureform/core/ast";
import {
    auto,
    center,
    column,
    end,
    flex,
    hidden,
    literal,
    none,
    pct,
    pointer,
    px,
    rem,
    rgb,
    solid,
    spaceBetween,
    start,
    transparent,
    unitless,
    when,
    wrap,
} from "@pureform/core/ast";
import type { ComponentHelpers } from "@pureform/preset";
import type { BaseColorGroup } from "@pureform/theme";

/**
 * Subset of `@pureform/preset`'s `ComponentHelpers` needed to build docs
 * components. Contravariant in theme vocabularies, so helpers from both
 * default and extended `pureform(...)` themes are assignable directly.
 */
export type DocsComponentHelpers = Pick<
    ComponentHelpers<BaseColorGroup>,
    | "sys"
    | "on"
    | "spacing"
    | "radius"
    | "textStyle"
    | "zIndex"
    | "componentTokens"
>;

const padInline = (
    value: NonNullable<StyleMap["paddingInlineStart"]>,
): StyleMap => ({
    paddingInlineStart: value,
    paddingInlineEnd: value,
});

const padBlock = (
    value: NonNullable<StyleMap["paddingBlockStart"]>,
): StyleMap => ({
    paddingBlockStart: value,
    paddingBlockEnd: value,
});

const marginInline = (
    value: NonNullable<StyleMap["marginInlineStart"]>,
): StyleMap => ({
    marginInlineStart: value,
    marginInlineEnd: value,
});

const marginZero: StyleMap = {
    marginBlockStart: px(0),
    marginBlockEnd: px(0),
    marginInlineStart: px(0),
    marginInlineEnd: px(0),
};

const paddingZero: StyleMap = {
    paddingBlockStart: px(0),
    paddingBlockEnd: px(0),
    paddingInlineStart: px(0),
    paddingInlineEnd: px(0),
};

const insetZero: StyleMap = {
    insetBlockStart: px(0),
    insetBlockEnd: px(0),
    insetInlineStart: px(0),
    insetInlineEnd: px(0),
};

export interface DocsPresetOptions {
    readonly sidebarWidth?: string;
    readonly tocWidth?: string;
    readonly headerHeight?: string;
    readonly maxWidth?: string;
}

export const DOCS_COMPONENT_NAMES = [
    "docsLayout",
    "docsSidebar",
    "docsPageTree",
    "docsPage",
    "docsBreadcrumbs",
    "docsToc",
    "docsFooter",
    "docsControl",
    "docsSearchDialog",
] as const;

export type DocsComponentName = (typeof DOCS_COMPONENT_NAMES)[number];

const lengthOption = (value: string | undefined, fallbackRem: number) =>
    value ? literal(value) : rem(fallbackRem);

export function createDocsLayout(
    helpers: DocsComponentHelpers,
    options: DocsPresetOptions = {},
) {
    const { tokens, ref } = helpers.componentTokens("docsLayout", {
        headerHeight: lengthOption(options.headerHeight, 3.5),
    });

    return defineSlotComponent({
        name: "docsLayout",
        slots: [
            "root",
            "header",
            "headerBrand",
            "headerTitle",
            "headerActions",
            "searchTrigger",
            "body",
            "main",
        ],
        tokens,
        recipe: {
            base: {
                root: {
                    minHeight: literal("100vh"),
                    display: flex,
                    flexDirection: column,
                    backgroundColor: helpers.sys("surface"),
                    color: helpers.sys("onSurface"),
                },
                header: {
                    position: literal("sticky"),
                    insetBlockStart: px(0),
                    zIndex: helpers.zIndex("raised"),
                    height: ref("headerHeight"),
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    ...padInline(helpers.spacing("5")),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockEndWidth: px(1),
                    borderBlockEndColor: helpers.sys("outlineVariant"),
                    backgroundColor: helpers.sys("surface"),
                },
                headerBrand: {
                    display: flex,
                    alignItems: center,
                    gap: helpers.spacing("3"),
                },
                headerTitle: {
                    textStyle: helpers.textStyle("titleMedium"),
                    fontWeight: unitless(700),
                    color: helpers.sys("onSurface"),
                },
                headerActions: {
                    display: flex,
                    alignItems: center,
                    gap: helpers.spacing("2"),
                },
                searchTrigger: {
                    ...padBlock(rem(0.375)),
                    ...padInline(helpers.spacing("3")),
                    borderRadius: helpers.radius("small"),
                    borderWidth: px(1),
                    borderStyle: solid,
                    borderColor: helpers.sys("outlineVariant"),
                    backgroundColor: when(
                        "hover",
                        helpers.sys("surfaceContainer"),
                        helpers.sys("surfaceContainerLow"),
                    ),
                    color: when(
                        "hover",
                        helpers.sys("onSurface"),
                        helpers.sys("onSurfaceVariant"),
                    ),
                    textStyle: helpers.textStyle("labelMedium"),
                    cursor: pointer,
                },
                body: {
                    display: flex,
                    flexGrow: unitless(1),
                },
                main: {
                    flexGrow: unitless(1),
                    minWidth: px(0),
                },
            },
        },
    });
}

export function createDocsSidebar(
    helpers: DocsComponentHelpers,
    options: DocsPresetOptions = {},
) {
    const { tokens, ref } = helpers.componentTokens("docsSidebar", {
        width: lengthOption(options.sidebarWidth, 16),
    });

    return defineSlotComponent({
        name: "docsSidebar",
        slots: ["root", "tabs", "tab"],
        tokens,
        recipe: {
            base: {
                root: {
                    width: ref("width"),
                    flexShrink: unitless(0),
                    ...padBlock(helpers.spacing("4")),
                    ...padInline(helpers.spacing("3")),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderInlineEndWidth: px(1),
                    borderInlineEndColor: helpers.sys("outlineVariant"),
                    backgroundColor: helpers.sys("surfaceContainerLow"),
                    overflow: auto,
                },
                tabs: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("1"),
                    marginBlockEnd: helpers.spacing("3"),
                    paddingBlockEnd: helpers.spacing("3"),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockEndWidth: px(1),
                    borderBlockEndColor: helpers.sys("outlineVariant"),
                },
                tab: {
                    display: literal("block"),
                    ...padBlock(rem(0.375)),
                    ...padInline(rem(0.625)),
                    borderRadius: helpers.radius("small"),
                    textStyle: helpers.textStyle("labelMedium"),
                    fontWeight: unitless(600),
                    backgroundColor: when()
                        .on("selected", helpers.sys("secondaryContainer"))
                        .on("hover", helpers.sys("surfaceContainer"))
                        .else(transparent),
                    color: when()
                        .on("selected", helpers.on("secondaryContainer"))
                        .on("hover", helpers.sys("onSurface"))
                        .else(helpers.sys("onSurfaceVariant")),
                },
            },
        },
    });
}

export function createDocsPageTree(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsPageTree",
        slots: [
            "root",
            "separator",
            "link",
            "folderRow",
            "folderTrigger",
            "folderToggle",
        ],
        recipe: {
            base: {
                root: {
                    ...marginZero,
                    ...paddingZero,
                    display: flex,
                    flexDirection: column,
                    gap: rem(0.125),
                },
                separator: {
                    textStyle: helpers.textStyle("labelSmall"),
                    fontWeight: unitless(600),
                    letterSpacing: rem(0.04),
                    color: helpers.sys("onSurfaceVariant"),
                    paddingBlockStart: helpers.spacing("3"),
                    paddingBlockEnd: helpers.spacing("1"),
                    ...padInline(helpers.spacing("2")),
                },
                link: {
                    display: flex,
                    alignItems: center,
                    gap: helpers.spacing("2"),
                    ...padBlock(rem(0.375)),
                    ...padInline(rem(0.625)),
                    borderRadius: helpers.radius("small"),
                    textStyle: helpers.textStyle("bodyMedium"),
                    fontWeight: when("selected", unitless(600), unitless(400)),
                    backgroundColor: when()
                        .on("selected", helpers.sys("secondaryContainer"))
                        .on("hover", helpers.sys("surfaceContainer"))
                        .else(transparent),
                    color: when()
                        .on("selected", helpers.on("secondaryContainer"))
                        .on("hover", helpers.sys("onSurface"))
                        .else(helpers.sys("onSurfaceVariant")),
                },
                folderRow: {
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    gap: helpers.spacing("1"),
                },
                folderTrigger: {
                    width: pct(100),
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    gap: helpers.spacing("2"),
                    ...padBlock(rem(0.375)),
                    ...padInline(rem(0.625)),
                    borderRadius: helpers.radius("small"),
                    borderWidth: px(0),
                    backgroundColor: when(
                        "hover",
                        helpers.sys("surfaceContainer"),
                        transparent,
                    ),
                    color: helpers.sys("onSurface"),
                    textStyle: helpers.textStyle("bodyMedium"),
                    fontWeight: unitless(600),
                    textAlign: start,
                    cursor: pointer,
                },
                folderToggle: {
                    display: flex,
                    alignItems: center,
                    justifyContent: center,
                    ...padBlock(helpers.spacing("1")),
                    ...padInline(rem(0.375)),
                    borderRadius: helpers.radius("small"),
                    borderWidth: px(0),
                    backgroundColor: when(
                        "hover",
                        helpers.sys("surfaceContainer"),
                        transparent,
                    ),
                    color: helpers.sys("onSurfaceVariant"),
                    cursor: pointer,
                },
            },
        },
    });
}

export function createDocsPage(
    helpers: DocsComponentHelpers,
    options: DocsPresetOptions = {},
) {
    const { tokens, ref } = helpers.componentTokens("docsPage", {
        maxWidth: lengthOption(options.maxWidth, 72),
    });

    return defineSlotComponent({
        name: "docsPage",
        slots: ["root", "article", "header", "title", "description", "prose"],
        tokens,
        recipe: {
            base: {
                root: {
                    display: flex,
                    gap: helpers.spacing("8"),
                    maxWidth: ref("maxWidth"),
                    ...marginInline(auto),
                    ...padBlock(helpers.spacing("8")),
                    ...padInline(helpers.spacing("6")),
                },
                article: {
                    flexGrow: unitless(1),
                    minWidth: px(0),
                },
                header: {
                    marginBlockEnd: helpers.spacing("6"),
                },
                title: {
                    ...marginZero,
                    textStyle: helpers.textStyle("headlineLarge"),
                    fontWeight: unitless(700),
                    color: helpers.sys("onSurface"),
                },
                description: {
                    marginBlockStart: helpers.spacing("2"),
                    textStyle: helpers.textStyle("bodyLarge"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                prose: {
                    color: helpers.sys("onSurface"),
                },
            },
        },
    });
}

export function createDocsBreadcrumbs(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsBreadcrumbs",
        slots: ["root", "link", "current", "separator"],
        recipe: {
            base: {
                root: {
                    display: flex,
                    alignItems: center,
                    flexWrap: wrap,
                    gap: rem(0.375),
                    marginBlockEnd: helpers.spacing("3"),
                    textStyle: helpers.textStyle("bodySmall"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                link: {
                    color: when(
                        "hover",
                        helpers.sys("onSurface"),
                        helpers.sys("onSurfaceVariant"),
                    ),
                },
                current: {
                    color: helpers.sys("onSurface"),
                    fontWeight: unitless(500),
                },
                separator: {
                    color: helpers.sys("onSurfaceVariant"),
                },
            },
        },
    });
}

export function createDocsToc(
    helpers: DocsComponentHelpers,
    options: DocsPresetOptions = {},
) {
    const { tokens, ref } = helpers.componentTokens("docsToc", {
        width: lengthOption(options.tocWidth, 14),
    });

    return defineSlotComponent({
        name: "docsToc",
        slots: ["root", "title", "list", "link"],
        tokens,
        recipe: {
            base: {
                root: {
                    width: ref("width"),
                    flexShrink: unitless(0),
                    position: literal("sticky"),
                    insetBlockStart: rem(5),
                    alignSelf: start,
                    textStyle: helpers.textStyle("bodySmall"),
                },
                title: {
                    fontWeight: unitless(600),
                    marginBlockEnd: helpers.spacing("2"),
                    color: helpers.sys("onSurface"),
                },
                list: {
                    ...marginZero,
                    ...paddingZero,
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("1"),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderInlineStartWidth: px(1),
                    borderInlineStartColor: helpers.sys("outlineVariant"),
                },
                link: {
                    display: literal("block"),
                    ...padBlock(rem(0.2)),
                    paddingInlineEnd: helpers.spacing("2"),
                    fontWeight: when("selected", unitless(600), unitless(400)),
                    color: when()
                        .on("selected", helpers.sys("primary"))
                        .on("hover", helpers.sys("onSurface"))
                        .else(helpers.sys("onSurfaceVariant")),
                },
            },
        },
    });
}

export function createDocsFooter(helpers: DocsComponentHelpers) {
    const cardStyle: StyleMap = {
        display: flex,
        flexDirection: column,
        gap: helpers.spacing("1"),
        flexGrow: unitless(1),
        flexBasis: rem(14),
        ...padBlock(helpers.spacing("3")),
        ...padInline(helpers.spacing("4")),
        borderRadius: helpers.radius("medium"),
        borderWidth: px(1),
        borderStyle: solid,
        borderColor: helpers.sys("outlineVariant"),
        backgroundColor: when(
            "hover",
            helpers.sys("surfaceContainer"),
            helpers.sys("surfaceContainerLow"),
        ),
        color: helpers.sys("onSurface"),
    };

    return defineSlotComponent({
        name: "docsFooter",
        slots: ["root", "card", "cardNext", "label", "title"],
        recipe: {
            base: {
                root: {
                    display: flex,
                    flexWrap: wrap,
                    gap: helpers.spacing("4"),
                    marginBlockStart: helpers.spacing("12"),
                    paddingBlockStart: helpers.spacing("6"),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockStartWidth: px(1),
                    borderBlockStartColor: helpers.sys("outlineVariant"),
                },
                card: cardStyle,
                cardNext: {
                    ...cardStyle,
                    marginInlineStart: auto,
                    textAlign: end,
                },
                label: {
                    textStyle: helpers.textStyle("labelSmall"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                title: {
                    textStyle: helpers.textStyle("titleSmall"),
                    fontWeight: unitless(600),
                },
            },
        },
    });
}

export function createDocsControl(helpers: DocsComponentHelpers) {
    return defineComponent({
        name: "docsControl",
        recipe: {
            base: {
                ...padBlock(rem(0.375)),
                ...padInline(rem(0.625)),
                borderRadius: helpers.radius("small"),
                borderWidth: px(1),
                borderStyle: solid,
                borderColor: helpers.sys("outlineVariant"),
                backgroundColor: when(
                    "hover",
                    helpers.sys("surfaceContainer"),
                    helpers.sys("surfaceContainerLow"),
                ),
                color: helpers.sys("onSurface"),
                textStyle: helpers.textStyle("labelMedium"),
                cursor: pointer,
            },
        },
    });
}

export function createDocsSearchDialog(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsSearchDialog",
        slots: [
            "backdrop",
            "panel",
            "input",
            "results",
            "empty",
            "item",
            "itemTitle",
            "itemSnippet",
        ],
        recipe: {
            base: {
                backdrop: {
                    position: literal("fixed"),
                    ...insetZero,
                    zIndex: helpers.zIndex("dialog"),
                    display: flex,
                    alignItems: start,
                    justifyContent: center,
                    paddingBlockStart: literal("10vh"),
                    backgroundColor: rgb(0, 0, 0, 0.45),
                },
                panel: {
                    width: pct(100),
                    maxWidth: rem(36),
                    ...marginInline(helpers.spacing("4")),
                    borderRadius: helpers.radius("medium"),
                    borderWidth: px(1),
                    borderStyle: solid,
                    borderColor: helpers.sys("outlineVariant"),
                    backgroundColor: helpers.sys("surface"),
                    color: helpers.sys("onSurface"),
                    overflow: hidden,
                },
                input: {
                    width: pct(100),
                    ...padBlock(helpers.spacing("3")),
                    ...padInline(helpers.spacing("4")),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockEndWidth: px(1),
                    borderBlockEndColor: helpers.sys("outlineVariant"),
                    outlineStyle: none,
                    backgroundColor: transparent,
                    color: helpers.sys("onSurface"),
                    textStyle: helpers.textStyle("bodyMedium"),
                },
                results: {
                    ...marginZero,
                    ...padBlock(helpers.spacing("2")),
                    ...padInline(helpers.spacing("2")),
                    maxHeight: rem(24),
                    overflow: auto,
                },
                empty: {
                    ...padBlock(helpers.spacing("4")),
                    ...padInline(helpers.spacing("3")),
                    textStyle: helpers.textStyle("bodyMedium"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                item: {
                    display: literal("block"),
                    width: pct(100),
                    textAlign: start,
                    ...padBlock(helpers.spacing("2")),
                    ...padInline(helpers.spacing("3")),
                    borderRadius: helpers.radius("small"),
                    borderWidth: px(0),
                    backgroundColor: when()
                        .on("selected", helpers.sys("secondaryContainer"))
                        .on("hover", helpers.sys("surfaceContainer"))
                        .else(transparent),
                    color: when(
                        "selected",
                        helpers.on("secondaryContainer"),
                        helpers.sys("onSurface"),
                    ),
                    cursor: pointer,
                },
                itemTitle: {
                    textStyle: helpers.textStyle("titleSmall"),
                    fontWeight: unitless(600),
                },
                itemSnippet: {
                    textStyle: helpers.textStyle("bodySmall"),
                    color: helpers.sys("onSurfaceVariant"),
                },
            },
        },
    });
}

/**
 * Returns all pureform-docs custom components, ready to spread into
 * `pureform({ components: ({ defaults, helpers }) => ({ ...defaults, ...docsComponents(helpers) }) })`.
 */
export function docsComponents(
    helpers: DocsComponentHelpers,
    options: DocsPresetOptions = {},
) {
    return {
        docsLayout: createDocsLayout(helpers, options),
        docsSidebar: createDocsSidebar(helpers, options),
        docsPageTree: createDocsPageTree(helpers),
        docsPage: createDocsPage(helpers, options),
        docsBreadcrumbs: createDocsBreadcrumbs(helpers),
        docsToc: createDocsToc(helpers, options),
        docsFooter: createDocsFooter(helpers),
        docsControl: createDocsControl(helpers),
        docsSearchDialog: createDocsSearchDialog(helpers),
    };
}
