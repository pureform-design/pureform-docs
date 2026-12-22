import { compileCss } from "@pureform/css-adapter";
import { compilePreset } from "@pureform/panda-adapter";
import type { ComponentHelpers } from "@pureform/preset";
import { pureform } from "@pureform/preset";
import type { BaseColorGroup } from "@pureform/theme";
import { describe, expect, expectTypeOf, it } from "vitest";

import type { DocsComponentHelpers } from "./index.js";
import { DOCS_COMPONENT_NAMES, docsComponents } from "./index.js";

describe("@pureform-docs/preset", () => {
    it("plugs docs components into pureform({ components }) and compiles with Panda CSS", () => {
        const config = pureform({
            components: ({ defaults, helpers }) => ({
                ...defaults,
                ...docsComponents(helpers),
            }),
        });

        for (const name of DOCS_COMPONENT_NAMES) {
            expect(config.components[name]).toBeDefined();
        }

        const panda = compilePreset(config, { name: "pureform", prefix: "pf" });
        expect(panda.theme?.slotRecipes?.docsLayout).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsSidebar).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsPageTree).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsPage).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsBreadcrumbs).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsToc).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsFooter).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsSearchDialog).toBeDefined();
        expect(panda.theme?.slotRecipes?.docsTypeTable).toBeDefined();
        expect(panda.theme?.recipes?.docsControl).toBeDefined();
    });

    it("compiles with @pureform/css-adapter (target-agnostic)", () => {
        const config = pureform({
            components: ({ defaults, helpers }) => ({
                ...defaults,
                ...docsComponents(helpers, {
                    sidebarWidth: "18rem",
                    tocWidth: "15rem",
                    headerHeight: "4rem",
                    maxWidth: "80rem",
                }),
            }),
        });

        const css = compileCss(config, { prefix: "pf" });
        expect(css).toContain("var(--pf-components-docsSidebar-width, 18rem)");
        expect(css).toContain("var(--pf-components-docsToc-width, 15rem)");
        expect(css).toContain(
            "var(--pf-components-docsLayout-headerHeight, 4rem)",
        );
        expect(css).toContain("var(--pf-components-docsPage-maxWidth, 80rem)");
        expect(css).toContain("var(--shiki-light)");
        expect(css).toContain("var(--shiki-dark)");
    });

    it("accepts helpers from extended pureform themes with custom fonts, text styles, and color groups", () => {
        expectTypeOf<
            ComponentHelpers<BaseColorGroup | "accent", "mono", "code">
        >().toExtend<DocsComponentHelpers>();
        expectTypeOf<
            ComponentHelpers<BaseColorGroup>
        >().toExtend<DocsComponentHelpers>();
    });
});
