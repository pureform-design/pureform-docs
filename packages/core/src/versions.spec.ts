import { describe, expect, it } from "vitest";

import { buildPageUrl } from "./i18n.js";
import { createDocsSource } from "./source.js";
import type { I18nConfig, VersionsConfig } from "./types.js";
import {
    extractVersionFromSegments,
    getNormalizedVersions,
    resolveVersion,
    switchVersionUrl,
    validateVersionsConfig,
} from "./versions.js";

const versions: VersionsConfig = {
    versions: [
        { id: "v2", label: "v2.0" },
        { id: "v1", label: "v1.x", deprecated: true },
    ],
    defaultVersion: "v2",
};

const i18n: I18nConfig = {
    languages: ["en", "fr"],
    defaultLanguage: "en",
};

describe("versions config & helpers", () => {
    it("validates versions configuration", () => {
        expect(() => validateVersionsConfig(versions)).not.toThrow();
        expect(() =>
            validateVersionsConfig({ versions: [], defaultVersion: "v1" }),
        ).toThrow(/at least one version/i);
        expect(() =>
            validateVersionsConfig({ versions: ["v1"], defaultVersion: "v2" }),
        ).toThrow(/defaultVersion/i);
        expect(() =>
            validateVersionsConfig({
                versions: ["v1", "v1"],
                defaultVersion: "v1",
            }),
        ).toThrow(/duplicate version id/i);
    });

    it("normalizes string and object version entries", () => {
        expect(
            getNormalizedVersions({
                versions: [
                    "v2",
                    { id: "v1", label: "Legacy", deprecated: true },
                ],
                defaultVersion: "v2",
            }),
        ).toEqual([
            { id: "v2", label: "v2" },
            { id: "v1", label: "Legacy", deprecated: true },
        ]);
    });

    it("resolves version fallback and extracts leading version segment", () => {
        expect(resolveVersion(undefined, versions)).toBe("v2");
        expect(resolveVersion("v1", versions)).toBe("v1");
        expect(resolveVersion("unknown", versions)).toBe("v2");
        expect(
            extractVersionFromSegments(["v1", "guides", "routing"], versions),
        ).toEqual({
            version: "v1",
            rest: ["guides", "routing"],
        });
        expect(
            extractVersionFromSegments(["guides", "routing"], versions),
        ).toEqual({
            version: "v2",
            rest: ["guides", "routing"],
        });
    });

    it("builds URLs respecting hideVersion and i18n", () => {
        expect(
            buildPageUrl(
                "/docs",
                ["guides", "routing"],
                undefined,
                undefined,
                "v2",
                versions,
            ),
        ).toBe("/docs/guides/routing");
        expect(
            buildPageUrl(
                "/docs",
                ["guides", "routing"],
                undefined,
                undefined,
                "v1",
                versions,
            ),
        ).toBe("/docs/v1/guides/routing");
        expect(
            buildPageUrl(
                "/docs",
                ["guides", "routing"],
                undefined,
                undefined,
                "v2",
                {
                    ...versions,
                    hideVersion: "never",
                },
            ),
        ).toBe("/docs/v2/guides/routing");
        expect(
            buildPageUrl(
                "/docs",
                ["guides", "routing"],
                "fr",
                i18n,
                "v1",
                versions,
            ),
        ).toBe("/fr/docs/v1/guides/routing");
        expect(
            buildPageUrl(
                "/docs",
                ["guides", "routing"],
                "fr",
                i18n,
                "v2",
                versions,
            ),
        ).toBe("/fr/docs/guides/routing");
    });

    it("switches version segments in URLs while preserving locale and slug", () => {
        expect(
            switchVersionUrl("/docs/guides/routing", "v1", {
                baseUrl: "/docs",
                versions,
            }),
        ).toBe("/docs/v1/guides/routing");
        expect(
            switchVersionUrl("/docs/v1/guides/routing", "v2", {
                baseUrl: "/docs",
                versions,
            }),
        ).toBe("/docs/guides/routing");
        expect(
            switchVersionUrl("/fr/docs/v1/guides/routing", "v2", {
                baseUrl: "/docs",
                i18n,
                locale: "fr",
                versions,
            }),
        ).toBe("/fr/docs/guides/routing");
        expect(
            switchVersionUrl("/fr/docs/guides/routing", "v1", {
                baseUrl: "/docs",
                i18n,
                locale: "fr",
                versions,
            }),
        ).toBe("/fr/docs/v1/guides/routing");
    });
});

describe("createDocsSource with versions", () => {
    it("partitions pages and trees by version and combines with i18n", () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            i18n,
            versions,
            pages: [
                {
                    filePath: "en/v2/index.mdx",
                    frontmatter: { title: "Home v2" },
                    load: async () => ({}),
                },
                {
                    filePath: "en/v2/guides/routing.mdx",
                    frontmatter: { title: "Routing v2" },
                    load: async () => ({}),
                },
                {
                    filePath: "en/v1/guides/routing.mdx",
                    frontmatter: { title: "Routing v1" },
                    load: async () => ({}),
                },
                {
                    filePath: "fr/v1/guides/routing.mdx",
                    frontmatter: { title: "Routage v1" },
                    load: async () => ({}),
                },
            ],
        });

        expect(source.getVersions()).toEqual([
            { id: "v2", label: "v2.0" },
            { id: "v1", label: "v1.x", deprecated: true },
        ]);

        // Default version & default locale
        const v2Routing = source.getPage(["guides", "routing"]);
        expect(v2Routing?.data.title).toBe("Routing v2");
        expect(v2Routing?.url).toBe("/docs/guides/routing");
        expect(v2Routing?.version).toBe("v2");

        // Explicit version
        const v1Routing = source.getPage(["guides", "routing"], "en", "v1");
        expect(v1Routing?.data.title).toBe("Routing v1");
        expect(v1Routing?.url).toBe("/docs/v1/guides/routing");
        expect(v1Routing?.version).toBe("v1");

        // Explicit locale + version
        const frV1Routing = source.getPage(["guides", "routing"], "fr", "v1");
        expect(frV1Routing?.data.title).toBe("Routage v1");
        expect(frV1Routing?.url).toBe("/fr/docs/v1/guides/routing");
        expect(frV1Routing?.locale).toBe("fr");
        expect(frV1Routing?.version).toBe("v1");

        // Separate page trees per version
        expect(source.getPages("en", "v2")).toHaveLength(2);
        expect(source.getPages("en", "v1")).toHaveLength(1);
        expect(source.getPageTree("en", "v1").children).toHaveLength(1);

        // generateParams includes version
        const params = source.generateParams();
        expect(params).toContainEqual({
            slug: ["guides", "routing"],
            lang: "fr",
            version: "v1",
        });
    });
});
