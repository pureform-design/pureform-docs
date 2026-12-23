import { describe, expect, it } from "vitest";

import {
    expandCodeCiteDirectives,
    formatCodeCiteMarkdown,
    normalizeCanonicalRepoPath,
    stripCodeCiteForToc,
} from "./code-cite.js";

describe("code-cite", () => {
    it("formats block and inline citations with explicit or auto-resolved href", () => {
        expect(
            formatCodeCiteMarkdown(
                {
                    path: "packages/core/src/source.ts",
                    lines: "120-165",
                    symbol: "createDocsSource",
                    note: "Builds the page tree.",
                },
                {
                    editSource: {
                        provider: "github",
                        owner: "pureform-design",
                        repo: "pureform-docs",
                    },
                },
            ),
        ).toBe(
            "> Source: [`createDocsSource` (`packages/core/src/source.ts:120-165`)](https://github.com/pureform-design/pureform-docs/blob/main/packages/core/src/source.ts#L120-L165) — Builds the page tree.",
        );

        expect(
            formatCodeCiteMarkdown(
                {
                    path: "src/app.ts",
                    lines: 42,
                },
                { inline: true },
            ),
        ).toBe("`src/app.ts:42`");
    });

    it("expands HTML and MDX code:cite and llm:only comment directives outside code fences", () => {
        const input = [
            "# Guide",
            "",
            '{/* code:cite path="packages/core/src/ai.ts" lines="10-20" symbol="buildLlmProviderLinks" */}',
            "",
            "<!-- llm:only",
            "Internal note for LLM readers: prefer `editSource` over `editLink`.",
            "-->",
            "",
            "```mdx",
            '{/* code:cite path="example.ts" */}',
            "<!-- llm:only stay untouched -->",
            "```",
        ].join("\n");

        const output = expandCodeCiteDirectives(input, {
            editSource: {
                provider: "gitlab",
                owner: "acme",
                repo: "docs",
            },
        });

        expect(output).toContain(
            "> Source: [`buildLlmProviderLinks` (`packages/core/src/ai.ts:10-20`)](https://gitlab.com/acme/docs/-/blob/main/packages/core/src/ai.ts#L10-20)",
        );
        expect(output).toContain(
            "Internal note for LLM readers: prefer `editSource` over `editLink`.",
        );
        expect(output).toContain('{/* code:cite path="example.ts" */}');
        expect(output).toContain("<!-- llm:only stay untouched -->");
    });

    it("strips <LlmOnly> and <CodeCite> for visible TOC extraction without touching code fences", () => {
        const raw = [
            "## Visible Heading",
            "",
            "<LlmOnly>",
            "## Hidden LLM Heading",
            "</LlmOnly>",
            "",
            '<CodeCite path="src/index.ts" />',
            "",
            "```mdx",
            "<LlmOnly>example</LlmOnly>",
            "```",
        ].join("\n");

        const stripped = stripCodeCiteForToc(raw);
        expect(stripped).toContain("## Visible Heading");
        expect(stripped).not.toContain("## Hidden LLM Heading");
        expect(stripped).not.toContain('<CodeCite path="src/index.ts" />');
        expect(stripped).toContain("<LlmOnly>example</LlmOnly>");
    });

    it("expands relative paths to canonical repo paths with commit SHA and single line support", () => {
        const sha = "deadbeef1234567890abcdef1234567890abcdef";
        expect(
            normalizeCanonicalRepoPath(
                "../../../../../packages/core/src/code-cite.ts",
                "apps/docs/content/docs/how-to/add-ai.mdx",
            ),
        ).toBe("packages/core/src/code-cite.ts");

        expect(
            formatCodeCiteMarkdown(
                {
                    path: "../../../../../packages/core/src/code-cite.ts",
                    line: 42,
                    symbol: "createCodeCiteMarkdownHandlers > CodeCite",
                },
                {
                    editSource: {
                        owner: "pureform-design",
                        repo: "pureform-docs",
                    },
                    commit: sha,
                    pageRepoPath: "apps/docs/content/docs/how-to/add-ai.mdx",
                },
            ),
        ).toBe(
            `> Source: [\`createCodeCiteMarkdownHandlers > CodeCite\` (\`packages/core/src/code-cite.ts:42\`)](https://github.com/pureform-design/pureform-docs/blob/${sha}/packages/core/src/code-cite.ts#L42)`,
        );
    });
});
