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
    solid,
    spaceBetween,
    start,
    transparent,
    unitless,
    viewportSize,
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
    "docsCodeTabs",
    "docsFeedback",
    "docsPageActions",
    "docsAskAi",
    "docsTypeTable",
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

    const compact = viewportSize({ max: px(599) });
    const expanded = viewportSize({ min: px(840) });

    return defineSlotComponent({
        name: "docsLayout",
        slots: [
            "root",
            "header",
            "headerBrand",
            "headerTitle",
            "headerActions",
            "menuTrigger",
            "searchTrigger",
            "searchIconTrigger",
            "aiTrigger",
            "aiIconTrigger",
            "body",
            "main",
        ],
        tokens,
        recipe: {
            base: {
                root: {
                    minHeight: literal("100dvh"),
                    display: flex,
                    flexDirection: column,
                    backgroundColor: helpers.sys("surface"),
                    color: helpers.sys("onSurface"),
                },
                header: {
                    position: literal("sticky"),
                    insetBlockStart: px(0),
                    zIndex: helpers.zIndex("raised"),
                    minHeight: ref("headerHeight"),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockEndWidth: px(1),
                    borderBlockEndColor: helpers.sys("outlineVariant"),
                },
                headerBrand: {
                    minWidth: px(0),
                },
                headerTitle: {
                    color: helpers.sys("onSurface"),
                    overflow: hidden,
                },
                headerActions: {
                    display: flex,
                    alignItems: center,
                    gap: when(
                        compact,
                        helpers.spacing("1"),
                        helpers.spacing("2"),
                    ),
                    flexShrink: unitless(0),
                },
                menuTrigger: {
                    display: when(expanded, none, flex),
                    alignItems: center,
                    flexShrink: unitless(0),
                },
                searchTrigger: {
                    display: when(compact, none, literal("inline-flex")),
                    flexShrink: unitless(0),
                    providedTokens: {
                        "components.button.accent":
                            helpers.sys("onSurfaceVariant"),
                    },
                },
                searchIconTrigger: {
                    display: when(compact, literal("inline-flex"), none),
                    flexShrink: unitless(0),
                },
                aiTrigger: {
                    display: when(compact, none, literal("inline-flex")),
                    flexShrink: unitless(0),
                    providedTokens: {
                        "components.button.accent":
                            helpers.sys("onSurfaceVariant"),
                    },
                },
                aiIconTrigger: {
                    display: when(compact, literal("inline-flex"), none),
                    flexShrink: unitless(0),
                },
                body: {
                    display: flex,
                    flexGrow: unitless(1),
                    minWidth: px(0),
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

    const belowExpanded = viewportSize({ max: px(839) });

    return defineSlotComponent({
        name: "docsSidebar",
        slots: ["root", "tabs", "tab"],
        tokens,
        recipe: {
            base: {
                root: {
                    display: when(belowExpanded, none, literal("block")),
                    position: literal("sticky"),
                    insetBlockStart: rem(4),
                    alignSelf: start,
                    height: literal("calc(100dvh - 4rem)"),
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
            "node",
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
                node: {
                    ...padBlock(helpers.spacing("2")),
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
                    flexGrow: unitless(1),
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

    const compact = viewportSize({ max: px(599) });
    const belowExpanded = viewportSize({ max: px(839) });

    return defineSlotComponent({
        name: "docsPage",
        slots: [
            "root",
            "article",
            "header",
            "title",
            "description",
            "meta",
            "prose",
            "skeleton",
        ],
        tokens,
        recipe: {
            base: {
                root: {
                    display: flex,
                    gap: when()
                        .on(compact, helpers.spacing("4"))
                        .on(belowExpanded, helpers.spacing("6"))
                        .else(helpers.spacing("8")),
                    maxWidth: ref("maxWidth"),
                    ...marginInline(auto),
                    paddingBlockStart: when()
                        .on(compact, helpers.spacing("4"))
                        .on(belowExpanded, helpers.spacing("6"))
                        .else(helpers.spacing("8")),
                    paddingBlockEnd: when()
                        .on(compact, helpers.spacing("6"))
                        .on(belowExpanded, helpers.spacing("6"))
                        .else(helpers.spacing("8")),
                    paddingInlineStart: when()
                        .on(compact, helpers.spacing("4"))
                        .on(belowExpanded, helpers.spacing("6"))
                        .else(helpers.spacing("8")),
                    paddingInlineEnd: when()
                        .on(compact, helpers.spacing("4"))
                        .on(belowExpanded, helpers.spacing("6"))
                        .else(helpers.spacing("8")),
                },
                article: {
                    flexGrow: unitless(1),
                    minWidth: px(0),
                },
                header: {
                    marginBlockEnd: when(
                        compact,
                        helpers.spacing("4"),
                        helpers.spacing("6"),
                    ),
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
                meta: {
                    display: flex,
                    alignItems: center,
                    flexWrap: wrap,
                    gap: helpers.spacing("3"),
                    marginBlockStart: helpers.spacing("3"),
                    textStyle: helpers.textStyle("bodySmall"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                prose: {
                    paddingBlockStart: when(
                        compact,
                        helpers.spacing("4"),
                        helpers.spacing("6"),
                    ),
                    color: helpers.sys("onSurface"),
                    rawRules: {
                        css: {
                            "& .shiki span": {
                                color: when(
                                    "dark",
                                    literal("var(--shiki-dark)"),
                                    literal("var(--shiki-light)"),
                                ),
                            },
                        },
                    },
                },
                skeleton: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("3"),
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

    const belowLarge = viewportSize({ max: px(1199) });

    return defineSlotComponent({
        name: "docsToc",
        slots: [
            "root",
            "header",
            "title",
            "progressTrack",
            "progressFill",
            "list",
            "link",
            "fab",
            "fabRing",
            "sheetBody",
        ],
        tokens,
        recipe: {
            base: {
                root: {
                    display: when(belowLarge, none, literal("block")),
                    width: ref("width"),
                    flexShrink: unitless(0),
                    position: literal("sticky"),
                    insetBlockStart: rem(5),
                    alignSelf: start,
                    textStyle: helpers.textStyle("bodySmall"),
                },
                header: {
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    gap: helpers.spacing("2"),
                    marginBlockEnd: helpers.spacing("2"),
                },
                title: {
                    fontWeight: unitless(600),
                    color: helpers.sys("onSurface"),
                },
                progressTrack: {
                    position: literal("relative"),
                    width: pct(100),
                    height: px(2),
                    borderRadius: px(999),
                    backgroundColor: helpers.sys("outlineVariant"),
                    overflow: hidden,
                    marginBlockEnd: helpers.spacing("3"),
                },
                progressFill: {
                    height: pct(100),
                    backgroundColor: helpers.sys("primary"),
                    borderRadius: px(999),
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
                fab: {
                    display: when(belowLarge, flex, none),
                    position: literal("fixed"),
                    insetBlockEnd: rem(1.5),
                    insetInlineEnd: rem(1.5),
                    zIndex: unitless(25),
                    width: rem(3.25),
                    height: rem(3.25),
                    ...paddingZero,
                    borderRadius: px(999),
                    alignItems: center,
                    justifyContent: center,
                    backgroundColor: helpers.sys("surfaceContainerHigh"),
                    color: helpers.sys("onSurface"),
                    borderStyle: solid,
                    borderWidth: px(1),
                    borderColor: helpers.sys("outlineVariant"),
                    cursor: pointer,
                },
                fabRing: {
                    position: literal("absolute"),
                    insetBlockStart: px(0),
                    insetBlockEnd: px(0),
                    insetInlineStart: px(0),
                    insetInlineEnd: px(0),
                    width: pct(100),
                    height: pct(100),
                    pointerEvents: none,
                },
                sheetBody: {
                    textStyle: helpers.textStyle("bodySmall"),
                },
            },
        },
    });
}

export function createDocsFooter(helpers: DocsComponentHelpers) {
    const compact = viewportSize({ max: px(599) });

    const cardStyle: StyleMap = {
        display: literal("block"),
        flexGrow: when(compact, unitless(0), unitless(1)),
        flexBasis: when(compact, auto, rem(14)),
        width: when(compact, pct(100), auto),
        color: helpers.sys("onSurface"),
    };

    return defineSlotComponent({
        name: "docsFooter",
        slots: [
            "root",
            "meta",
            "metaLink",
            "card",
            "cardNext",
            "label",
            "title",
            "titleNext",
        ],
        recipe: {
            base: {
                root: {
                    display: flex,
                    flexDirection: when(compact, column, literal("row")),
                    flexWrap: wrap,
                    gap: helpers.spacing("4"),
                    marginBlockStart: helpers.spacing("6"),
                    paddingBlockStart: helpers.spacing("6"),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockStartWidth: px(1),
                    borderBlockStartColor: helpers.sys("outlineVariant"),
                },
                meta: {
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    flexWrap: wrap,
                    gap: helpers.spacing("3"),
                    marginBlockStart: helpers.spacing("10"),
                    textStyle: helpers.textStyle("bodySmall"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                metaLink: {
                    display: flex,
                    alignItems: center,
                    gap: helpers.spacing("1"),
                    color: when(
                        "hover",
                        helpers.sys("onSurface"),
                        helpers.sys("onSurfaceVariant"),
                    ),
                },
                card: cardStyle,
                cardNext: {
                    ...cardStyle,
                    marginInlineStart: when(compact, px(0), auto),
                    textAlign: end,
                },
                label: {
                    display: literal("block"),
                    marginBlockEnd: helpers.spacing("1"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                title: {
                    display: flex,
                    alignItems: center,
                    gap: helpers.spacing("1"),
                    fontWeight: unitless(600),
                },
                titleNext: {
                    display: flex,
                    alignItems: center,
                    justifyContent: end,
                    gap: helpers.spacing("1"),
                    fontWeight: unitless(600),
                },
            },
        },
    });
}

export function createDocsControl() {
    return defineComponent({
        name: "docsControl",
        recipe: {
            base: {
                flexShrink: unitless(0),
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
            "groupLabel",
            "empty",
            "loading",
            "item",
            "itemTitle",
            "itemSnippet",
        ],
        recipe: {
            base: {
                backdrop: {},
                panel: {
                    width: pct(100),
                    maxWidth: rem(36),
                },
                input: {},
                results: {
                    ...marginZero,
                    ...padBlock(helpers.spacing("2")),
                    ...paddingZero,
                    marginBlockStart: helpers.spacing("3"),
                    maxHeight: rem(24),
                    overflow: auto,
                },
                groupLabel: {
                    ...padBlock(helpers.spacing("1")),
                    ...padInline(helpers.spacing("3")),
                    textStyle: helpers.textStyle("labelSmall"),
                    color: helpers.sys("onSurfaceVariant"),
                    fontWeight: unitless(600),
                },
                empty: {
                    ...padBlock(helpers.spacing("4")),
                    ...padInline(helpers.spacing("3")),
                    color: helpers.sys("onSurfaceVariant"),
                },
                loading: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("2"),
                    ...padBlock(helpers.spacing("3")),
                    ...padInline(helpers.spacing("3")),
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
                    color: when()
                        .on("selected", helpers.on("secondaryContainer"))
                        .on("hover", helpers.sys("onSurface"))
                        .else(helpers.sys("onSurface")),
                    cursor: pointer,
                },
                itemTitle: {
                    display: literal("block"),
                    fontWeight: unitless(600),
                },
                itemSnippet: {
                    display: literal("block"),
                    color: helpers.sys("onSurfaceVariant"),
                },
            },
        },
    });
}

export function createDocsCodeTabs(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsCodeTabs",
        slots: ["root", "panel"],
        recipe: {
            base: {
                root: {
                    marginBlockStart: helpers.spacing("4"),
                    marginBlockEnd: helpers.spacing("4"),
                },
                panel: {},
            },
        },
    });
}

export function createDocsFeedback(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsFeedback",
        slots: ["root", "prompt", "actions", "form", "thanks"],
        recipe: {
            base: {
                root: {
                    marginBlockStart: helpers.spacing("8"),
                    ...padBlock(helpers.spacing("4")),
                    ...padInline(helpers.spacing("4")),
                    borderWidth: px(1),
                    borderStyle: literal("solid"),
                    borderColor: helpers.sys("outlineVariant"),
                    borderRadius: helpers.radius("medium"),
                    backgroundColor: helpers.sys("surfaceContainerLowest"),
                },
                prompt: {
                    fontWeight: unitless(600),
                    color: helpers.sys("onSurface"),
                },
                actions: {
                    display: flex,
                    alignItems: center,
                    flexWrap: wrap,
                    gap: helpers.spacing("2"),
                    marginBlockStart: helpers.spacing("3"),
                },
                form: {
                    display: flex,
                    flexDirection: literal("column"),
                    gap: helpers.spacing("3"),
                    marginBlockStart: helpers.spacing("3"),
                },
                thanks: {
                    ...marginZero,
                    color: helpers.sys("onSurfaceVariant"),
                },
            },
        },
    });
}

export function createDocsPageActions(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsPageActions",
        slots: ["root", "link"],
        recipe: {
            base: {
                root: {
                    display: flex,
                    alignItems: center,
                    flexWrap: wrap,
                    gap: helpers.spacing("2"),
                    marginBlockStart: helpers.spacing("3"),
                },
                link: {
                    display: literal("inline-flex"),
                    alignItems: center,
                    gap: helpers.spacing("1"),
                    ...padBlock(helpers.spacing("1")),
                    ...padInline(helpers.spacing("2")),
                    borderWidth: px(1),
                    borderStyle: literal("solid"),
                    borderColor: helpers.sys("outlineVariant"),
                    borderRadius: helpers.radius("small"),
                    textStyle: helpers.textStyle("labelMedium"),
                    color: when(
                        "hover",
                        helpers.sys("onSurface"),
                        helpers.sys("onSurfaceVariant"),
                    ),
                    backgroundColor: when(
                        "hover",
                        helpers.sys("surfaceContainer"),
                        transparent,
                    ),
                },
            },
        },
    });
}

export function createDocsAskAi(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsAskAi",
        slots: [
            "headline",
            "body",
            "headerMeta",
            "runtimeBadge",
            "modelSelect",
            "modelOption",
            "modelOptionSubtitle",
            "statusCard",
            "statusTitle",
            "statusDetail",
            "statusActions",
            "progressRow",
            "messages",
            "empty",
            "message",
            "messageUser",
            "messageAssistant",
            "messageRole",
            "messageContent",
            "thinkingSkeleton",
            "citations",
            "citationLink",
            "error",
            "form",
            "formActions",
        ],
        recipe: {
            base: {
                headline: {
                    display: literal("inline-flex"),
                    alignItems: center,
                    gap: helpers.spacing("2"),
                },
                body: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("3"),
                    height: pct(100),
                    paddingBlockEnd: helpers.spacing("4"),
                },
                headerMeta: {
                    display: flex,
                    flexDirection: column,
                    alignItems: literal("stretch"),
                    gap: helpers.spacing("2"),
                },
                runtimeBadge: {
                    display: literal("inline-flex"),
                    alignItems: center,
                    alignSelf: literal("flex-start"),
                    gap: helpers.spacing("1"),
                    ...padBlock(px(2)),
                    ...padInline(helpers.spacing("2")),
                    borderRadius: helpers.radius("small"),
                    backgroundColor: helpers.sys("surfaceContainerHigh"),
                    color: helpers.sys("onSurfaceVariant"),
                    textStyle: helpers.textStyle("labelSmall"),
                },
                modelSelect: {
                    width: pct(100),
                    maxWidth: pct(100),
                },
                modelOption: {
                    display: flex,
                    flexDirection: column,
                    gap: px(2),
                },
                modelOptionSubtitle: {
                    color: helpers.sys("onSurfaceVariant"),
                    textStyle: helpers.textStyle("bodySmall"),
                },
                statusCard: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("2"),
                    ...padBlock(helpers.spacing("3")),
                    ...padInline(helpers.spacing("3")),
                    borderRadius: helpers.radius("medium"),
                    backgroundColor: helpers.sys("surfaceContainerLow"),
                    borderWidth: px(1),
                    borderStyle: literal("solid"),
                    borderColor: helpers.sys("outlineVariant"),
                },
                statusTitle: {
                    ...marginZero,
                    textStyle: helpers.textStyle("titleSmall"),
                    color: helpers.sys("onSurface"),
                },
                statusDetail: {
                    ...marginZero,
                    textStyle: helpers.textStyle("bodySmall"),
                    color: helpers.sys("onSurfaceVariant"),
                },
                statusActions: {
                    display: flex,
                    alignItems: center,
                    gap: helpers.spacing("2"),
                    marginBlockStart: helpers.spacing("1"),
                },
                progressRow: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("1"),
                },
                messages: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("3"),
                    flexGrow: unitless(1),
                    overflow: auto,
                },
                empty: {
                    ...marginZero,
                    color: helpers.sys("onSurfaceVariant"),
                    textStyle: helpers.textStyle("bodyMedium"),
                },
                message: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("1"),
                },
                messageUser: {
                    alignSelf: literal("flex-end"),
                    width: literal("fit-content"),
                    maxWidth: pct(85),
                    ...padBlock(helpers.spacing("3")),
                    ...padInline(helpers.spacing("3")),
                    borderRadius: helpers.radius("large"),
                    borderEndEndRadius: helpers.radius("extraSmall"),
                    backgroundColor: helpers.sys("secondaryContainer"),
                    color: helpers.on("secondaryContainer"),
                },
                messageAssistant: {
                    alignSelf: literal("stretch"),
                    width: pct(100),
                    color: helpers.sys("onSurface"),
                },
                messageRole: {
                    textStyle: helpers.textStyle("labelSmall"),
                    fontWeight: unitless(600),
                    color: helpers.sys("onSurfaceVariant"),
                },
                messageContent: {
                    textStyle: helpers.textStyle("bodyMedium"),
                },
                thinkingSkeleton: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("2"),
                    width: pct(100),
                    paddingBlockStart: helpers.spacing("1"),
                },
                citations: {
                    display: flex,
                    flexWrap: wrap,
                    gap: helpers.spacing("2"),
                    marginBlockStart: helpers.spacing("2"),
                },
                citationLink: {
                    display: literal("inline-flex"),
                    alignItems: center,
                    ...padBlock(px(2)),
                    ...padInline(helpers.spacing("2")),
                    borderWidth: px(1),
                    borderStyle: literal("solid"),
                    borderColor: helpers.sys("outlineVariant"),
                    borderRadius: helpers.radius("small"),
                    textStyle: helpers.textStyle("labelSmall"),
                    color: helpers.sys("primary"),
                },
                error: {
                    ...marginZero,
                    color: helpers.sys("error"),
                    textStyle: helpers.textStyle("bodySmall"),
                },
                form: {
                    display: flex,
                    flexDirection: column,
                    gap: helpers.spacing("2"),
                },
                formActions: {
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    gap: helpers.spacing("2"),
                },
            },
        },
    });
}

const MONOSPACE_FONT = literal(
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
);

export function createDocsTypeTable(helpers: DocsComponentHelpers) {
    return defineSlotComponent({
        name: "docsTypeTable",
        slots: [
            "root",
            "header",
            "title",
            "scroll",
            "prop",
            "required",
            "type",
            "defaultValue",
            "deprecated",
            "deprecatedNote",
        ],
        recipe: {
            base: {
                root: {
                    marginBlockStart: helpers.spacing("4"),
                    marginBlockEnd: helpers.spacing("4"),
                    borderWidth: px(1),
                    borderStyle: solid,
                    borderColor: helpers.sys("outlineVariant"),
                    borderRadius: helpers.radius("medium"),
                    overflow: hidden,
                    backgroundColor: helpers.sys("surface"),
                },
                header: {
                    display: flex,
                    alignItems: center,
                    justifyContent: spaceBetween,
                    gap: helpers.spacing("2"),
                    ...padBlock(helpers.spacing("3")),
                    ...padInline(helpers.spacing("4")),
                    backgroundColor: helpers.sys("surfaceContainerLow"),
                    borderStyle: solid,
                    borderWidth: px(0),
                    borderBlockEndWidth: px(1),
                    borderBlockEndColor: helpers.sys("outlineVariant"),
                },
                title: {
                    ...marginZero,
                    textStyle: helpers.textStyle("titleSmall"),
                    fontFamily: MONOSPACE_FONT,
                    fontWeight: unitless(600),
                    color: helpers.sys("onSurface"),
                },
                scroll: {
                    overflow: auto,
                    width: pct(100),
                },
                prop: {
                    fontFamily: MONOSPACE_FONT,
                    fontWeight: unitless(600),
                    color: helpers.sys("onSurface"),
                },
                required: {
                    color: helpers.sys("error"),
                    marginInlineStart: px(2),
                    fontWeight: unitless(600),
                },
                type: {
                    fontFamily: MONOSPACE_FONT,
                    color: helpers.sys("primary"),
                },
                defaultValue: {
                    fontFamily: MONOSPACE_FONT,
                    color: helpers.sys("onSurfaceVariant"),
                },
                deprecated: {
                    marginInlineStart: helpers.spacing("2"),
                },
                deprecatedNote: {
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
        docsControl: createDocsControl(),
        docsSearchDialog: createDocsSearchDialog(helpers),
        docsCodeTabs: createDocsCodeTabs(helpers),
        docsFeedback: createDocsFeedback(helpers),
        docsPageActions: createDocsPageActions(helpers),
        docsAskAi: createDocsAskAi(helpers),
        docsTypeTable: createDocsTypeTable(helpers),
    };
}
