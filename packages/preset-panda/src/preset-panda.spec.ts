import { describe, expect, it } from "vitest";

import { docsPreset } from "./index";

describe("@pureform-docs/preset-panda", () => {
    it("creates a named Panda CSS preset with docs layout tokens and globalCss", () => {
        const preset = docsPreset({
            sidebarWidth: "18rem",
            headerHeight: "4rem",
        });

        expect(preset.name).toBe("@pureform-docs/preset-panda");
        expect(preset.theme?.extend?.tokens?.sizes).toMatchObject({
            "docs.sidebar": { value: "18rem" },
            "docs.header": { value: "4rem" },
        });
        expect(preset.globalCss).toHaveProperty(".pf-docs-layout");
        expect(preset.globalCss).toHaveProperty(".pf-docs-sidebar");
        expect(preset.globalCss).toHaveProperty(".pf-docs-page");
        expect(preset.globalCss).toHaveProperty(".pf-docs-search-dialog");
    });
});
