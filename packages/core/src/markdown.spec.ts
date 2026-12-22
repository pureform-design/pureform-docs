import { describe, expect, it } from "vitest";

import {
    parseMarkdown,
    parseMarkdownInline,
    sanitizeMarkdownHref,
} from "./markdown.js";

describe("parseMarkdown", () => {
    it("parses headings, paragraphs, inline formatting, and links", () => {
        const blocks = parseMarkdown(
            [
                "## Scaffolding docs",
                "",
                "Use **Framework adapters** (`@pureform-docs/solid-start`) and see [the guide](/docs/reference/framework-adapters).",
            ].join("\n"),
        );

        expect(blocks).toEqual([
            {
                type: "heading",
                depth: 2,
                children: [{ type: "text", value: "Scaffolding docs" }],
            },
            {
                type: "paragraph",
                children: [
                    { type: "text", value: "Use " },
                    {
                        type: "strong",
                        children: [
                            { type: "text", value: "Framework adapters" },
                        ],
                    },
                    { type: "text", value: " (" },
                    { type: "code", value: "@pureform-docs/solid-start" },
                    { type: "text", value: ") and see " },
                    {
                        type: "link",
                        href: "/docs/reference/framework-adapters",
                        children: [{ type: "text", value: "the guide" }],
                    },
                    { type: "text", value: "." },
                ],
            },
        ]);
    });

    it("parses fenced code blocks including unclosed fences while streaming", () => {
        const closed = parseMarkdown("```ts\nconst x = 1;\n```");
        expect(closed).toEqual([
            { type: "code", language: "ts", value: "const x = 1;" },
        ]);

        const streaming = parseMarkdown("```bash\nbun add @pureform-docs/core");
        expect(streaming).toEqual([
            {
                type: "code",
                language: "bash",
                value: "bun add @pureform-docs/core",
            },
        ]);
    });

    it("parses lists, blockquotes, tables, and horizontal rules", () => {
        const blocks = parseMarkdown(
            [
                "- Core logic",
                "- Vite virtual modules",
                "",
                "1. Install",
                "2. Configure",
                "",
                "> **Answer**: Use the framework adapter.",
                "",
                "| Package | Purpose |",
                "| --- | --- |",
                "| `core` | Shared logic |",
                "",
                "---",
            ].join("\n"),
        );

        expect(blocks.map((block) => block.type)).toEqual([
            "list",
            "list",
            "blockquote",
            "table",
            "hr",
        ]);
        expect(blocks[0]).toMatchObject({ ordered: false });
        expect(blocks[1]).toMatchObject({ ordered: true });
    });

    it("sanitizes unsafe link protocols and preserves snake_case words", () => {
        expect(sanitizeMarkdownHref("javascript:alert(1)")).toBeUndefined();
        expect(sanitizeMarkdownHref("data:text/html,hi")).toBeUndefined();
        expect(sanitizeMarkdownHref("/docs/intro")).toBe("/docs/intro");
        expect(sanitizeMarkdownHref("https://example.com")).toBe(
            "https://example.com",
        );

        const inline = parseMarkdownInline(
            "foo_bar_baz and [bad](javascript:alert(1))",
        );
        expect(inline).toEqual([
            {
                type: "text",
                value: "foo_bar_baz and [bad](javascript:alert(1))",
            },
        ]);
    });

    it("supports CommonMark nested lists, reference links, and treats raw HTML as plain text", () => {
        const blocks = parseMarkdown(
            [
                "- Parent",
                "  - Child",
                "",
                "See [Pureform Docs][docs] and <script>alert(1)</script>.",
                "",
                "[docs]: https://example.com/docs",
            ].join("\n"),
        );

        expect(blocks[0]).toEqual({
            type: "list",
            ordered: false,
            items: [
                [
                    {
                        type: "paragraph",
                        children: [{ type: "text", value: "Parent" }],
                    },
                    {
                        type: "list",
                        ordered: false,
                        items: [
                            [
                                {
                                    type: "paragraph",
                                    children: [
                                        { type: "text", value: "Child" },
                                    ],
                                },
                            ],
                        ],
                    },
                ],
            ],
        });

        expect(blocks[1]).toEqual({
            type: "paragraph",
            children: [
                { type: "text", value: "See " },
                {
                    type: "link",
                    href: "https://example.com/docs",
                    children: [{ type: "text", value: "Pureform Docs" }],
                },
                { type: "text", value: " and <script>alert(1)</script>." },
            ],
        });
    });
});
