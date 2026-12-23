import { describe, expect, it } from "vitest";

import {
    extractCodeCitations,
    formatCodeCiteIssues,
    validateCodeCitations,
    type CodeCiteFileReader,
} from "./code-cite-check.js";

const mockFiles: Record<string, string> = {
    "packages/core/src/source.ts": [
        "export interface DocsSourceOptions {}",
        "export function createDocsSource() {",
        "    return { getPages: () => [] };",
        "}",
    ].join("\n"),
};

const mockReader: CodeCiteFileReader = {
    readFile: (path) => mockFiles[path],
    verifyCommit: (ref) => ref === "abc1234",
};

describe("code-cite-check", () => {
    it("extracts JSX <CodeCite> and comment directives outside fenced code blocks", () => {
        const raw = [
            "# Title",
            "",
            '<CodeCite path="packages/core/src/source.ts" lines="2-4" symbol="createDocsSource" />',
            "",
            "```mdx",
            '<CodeCite path="does-not-exist.ts" />',
            '{/* code:cite path="also-ignored.ts" */}',
            "```",
            "",
            "Inline docs mention `<CodeCite>` and `{/* code:cite ... */}` safely.",
            "",
            '{/* code:cite path="packages/core/src/source.ts" line="1" symbol="DocsSourceOptions" */}',
        ].join("\n");

        const cites = extractCodeCitations(raw);
        expect(cites).toHaveLength(2);
        expect(cites[0]?.line).toBe(3);
        expect(cites[0]?.canonicalPath).toBe("packages/core/src/source.ts");
        expect(cites[0]?.props.lines).toBe("2-4");
        expect(cites[1]?.line).toBe(12);
        expect(cites[1]?.props.symbol).toBe("DocsSourceOptions");
    });

    it("passes valid citations and catches missing files, bad ranges, out-of-range lines, missing symbols, and bad commits", () => {
        const validIssues = validateCodeCitations(
            [
                {
                    filePath: "guide.mdx",
                    rawSource:
                        '<CodeCite path="packages/core/src/source.ts" lines="2-4" symbol="createDocsSource > getPages" commit="abc1234" />',
                },
            ],
            mockReader,
            { checkCommits: true },
        );
        expect(validIssues).toHaveLength(0);

        const invalidIssues = validateCodeCitations(
            [
                {
                    filePath: "broken.mdx",
                    rawSource: [
                        "<CodeCite />",
                        '<CodeCite path="packages/core/src/missing.ts" />',
                        '<CodeCite path="packages/core/src/source.ts" lines="10-2" />',
                        '<CodeCite path="packages/core/src/source.ts" lines="1-99" />',
                        '<CodeCite path="packages/core/src/source.ts" symbol="nonExistentFn" />',
                        '<CodeCite path="packages/core/src/source.ts" line="1" symbol="createDocsSource" />',
                        '<CodeCite path="packages/core/src/source.ts" commit="deadbeef" />',
                    ].join("\n"),
                },
            ],
            mockReader,
            { checkCommits: true },
        );

        expect(invalidIssues.map((i) => i.reason)).toEqual([
            "missing-path",
            "missing-file",
            "invalid-line-range",
            "line-out-of-range",
            "missing-symbol",
            "missing-symbol",
            "invalid-commit",
        ]);
        expect(formatCodeCiteIssues(invalidIssues)).toContain(
            "Found 7 invalid code citations:",
        );
    });

    it("respects configurable check toggles and ignore rules", () => {
        const issues = validateCodeCitations(
            [
                {
                    filePath: "guide.mdx",
                    rawSource: [
                        '<CodeCite path="packages/core/src/source.ts" lines="1-99" symbol="missingSym" />',
                        '<CodeCite path="ignored/file.ts" />',
                    ].join("\n"),
                },
            ],
            mockReader,
            {
                checkLines: false,
                checkSymbols: false,
                ignore: ["ignored/"],
            },
        );
        expect(issues).toHaveLength(0);
    });

    it("supports custom verifySymbol with fallback to lexical and symbolMode override", () => {
        const pages = [
            {
                filePath: "guide.mdx",
                rawSource:
                    '<CodeCite path="packages/core/src/source.ts" symbol="createDocsSource" />',
            },
        ];

        // Custom verifier rejects symbol even though lexical would match
        const rejected = validateCodeCitations(pages, mockReader, {
            verifySymbol: () => false,
        });
        expect(rejected.map((i) => i.reason)).toEqual(["missing-symbol"]);

        // symbolMode: "lexical" bypasses custom verifier
        const lexicalBypass = validateCodeCitations(pages, mockReader, {
            symbolMode: "lexical",
            verifySymbol: () => false,
        });
        expect(lexicalBypass).toHaveLength(0);

        // Returning undefined falls back to lexical check
        const fallback = validateCodeCitations(pages, mockReader, {
            verifySymbol: () => undefined,
        });
        expect(fallback).toHaveLength(0);
    });
});
