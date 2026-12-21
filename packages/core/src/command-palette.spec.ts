import { describe, expect, it, vi } from "vitest";

import {
    buildBuiltinCommandActions,
    filterCommandActions,
    matchesCommandAction,
    stepPaletteIndex,
} from "./command-palette.js";
import {
    buildPageFeedbackPayload,
    resolveInitialSyncedTab,
} from "./preferences.js";

describe("command-palette helpers", () => {
    it("matches and filters actions by title, description, and keywords", () => {
        const actions = [
            {
                id: "theme",
                title: "Switch to dark theme",
                description: "Toggle color scheme",
                keywords: ["mode", "night"],
                onSelect: () => {},
            },
            {
                id: "github",
                title: "Open GitHub",
                keywords: ["repo", "source"],
                onSelect: () => {},
            },
        ];

        expect(matchesCommandAction(actions[0]!, "")).toBe(true);
        expect(matchesCommandAction(actions[0]!, "night")).toBe(true);
        expect(matchesCommandAction(actions[0]!, "color scheme")).toBe(true);
        expect(filterCommandActions(actions, "repo").map((a) => a.id)).toEqual([
            "github",
        ]);
    });

    it("steps palette index with wraparound", () => {
        expect(stepPaletteIndex(0, -1, 3)).toBe(2);
        expect(stepPaletteIndex(2, 1, 3)).toBe(0);
        expect(stepPaletteIndex(1, 1, 3)).toBe(2);
        expect(stepPaletteIndex(0, 1, 0)).toBe(0);
    });

    it("builds built-in actions including locale and version switching", () => {
        const navigate = vi.fn<(to: string) => void>();
        const actions = buildBuiltinCommandActions({
            i18n: { languages: ["en", "fr"], defaultLanguage: "en" },
            locale: "en",
            baseUrl: "/docs",
            versions: {
                versions: [
                    { id: "v2", label: "v2.0" },
                    { id: "v1", label: "v1.x" },
                ],
                defaultVersion: "v2",
            },
            version: "v2",
            getPathname: () => "/docs/guides/routing",
            navigate,
        });

        const ids = actions.map((a) => a.id);
        expect(ids).toContain("builtin:toggle-theme");
        expect(ids).toContain("builtin:copy-url");
        expect(ids).toContain("builtin:locale:fr");
        expect(ids).toContain("builtin:version:v1");
        expect(ids).not.toContain("builtin:locale:en");
        expect(ids).not.toContain("builtin:version:v2");

        const switchV1 = actions.find((a) => a.id === "builtin:version:v1");
        void switchV1?.onSelect();
        expect(navigate).toHaveBeenCalledWith("/docs/v1/guides/routing");
    });

    it("builds normalized feedback payload and resolves initial synced tab", () => {
        expect(buildPageFeedbackPayload("/docs", true, "  Great!  ")).toEqual({
            url: "/docs",
            helpful: true,
            comment: "Great!",
        });
        expect(buildPageFeedbackPayload("/docs", false, "   ")).toEqual({
            url: "/docs",
            helpful: false,
        });
        expect(resolveInitialSyncedTab(["npm", "bun"], "bun", undefined)).toBe(
            "bun",
        );
        expect(
            resolveInitialSyncedTab(["npm", "bun"], undefined, undefined),
        ).toBe("npm");
    });
});
