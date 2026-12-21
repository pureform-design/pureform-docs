import { describe, expect, it } from "vitest";

import {
    checkDocsLinks,
    createDocsSource,
    estimateReadingTime,
    formatBrokenLinks,
    formatReadingTime,
} from "./index.js";

describe("estimateReadingTime", () => {
    it("returns 0 minutes for empty or whitespace-only content", () => {
        expect(estimateReadingTime("")).toEqual({ minutes: 0, words: 0 });
        expect(estimateReadingTime("   \n\n  ")).toEqual({
            minutes: 0,
            words: 0,
        });
        expect(formatReadingTime({ minutes: 0, words: 0 })).toBe(
            "< 1 min read",
        );
    });

    it("estimates prose reading time at 220 wpm by default", () => {
        const prose = Array.from({ length: 440 }, () => "word").join(" ");
        const result = estimateReadingTime(prose);
        expect(result).toEqual({ minutes: 2, words: 440 });
        expect(formatReadingTime(result)).toBe("2 min read");
    });

    it("weights fenced code blocks at codeWordsPerMinute", () => {
        const code = Array.from({ length: 200 }, () => "const").join(" ");
        const md = `# Title\n\n\`\`\`ts\n${code}\n\`\`\`\n`;
        const result = estimateReadingTime(md);
        // 1 prose word ("Title") / 220 + 200 code words / 100 => ~2.004 => ceil 3
        expect(result.words).toBe(201);
        expect(result.minutes).toBe(3);
    });

    it("strips frontmatter, links, and JSX tags before counting", () => {
        const md = `---
title: Hello
description: Ignored metadata
---

<Callout>Read the [guide](https://example.com/very/long/url) now.</Callout>
`;
        const result = estimateReadingTime(md);
        expect(result.words).toBe(4);
        expect(result.minutes).toBe(1);
    });
});

describe("createDocsSource metadata forwarding & overrides", () => {
    it("forwards readingTime, lastModified, and editUrl and respects frontmatter overrides", () => {
        const source = createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "intro.mdx",
                    frontmatter: { title: "Intro" },
                    readingTime: { minutes: 3, words: 610 },
                    lastModified: "2026-04-01T00:00:00Z",
                    editUrl: "https://example.com/edit/intro.mdx",
                    load: async () => ({}),
                },
                {
                    filePath: "override.mdx",
                    frontmatter: {
                        title: "Override",
                        readingTime: 7,
                        lastModified: "2026-05-01T00:00:00Z",
                        editUrl: false,
                    },
                    readingTime: { minutes: 2, words: 400 },
                    lastModified: "2026-01-01T00:00:00Z",
                    editUrl: "https://example.com/edit/override.mdx",
                    load: async () => ({}),
                },
                {
                    filePath: "hidden-rt.mdx",
                    frontmatter: { title: "Hidden RT", readingTime: false },
                    readingTime: { minutes: 4, words: 800 },
                    load: async () => ({}),
                },
            ],
        });

        const intro = source.getPage(["intro"]);
        expect(intro?.readingTime).toEqual({ minutes: 3, words: 610 });
        expect(intro?.lastModified).toBe("2026-04-01T00:00:00Z");
        expect(intro?.editUrl).toBe("https://example.com/edit/intro.mdx");

        const override = source.getPage(["override"]);
        expect(override?.readingTime).toEqual({ minutes: 7, words: 400 });
        expect(override?.lastModified).toBe("2026-05-01T00:00:00Z");
        expect(override?.editUrl).toBeUndefined();

        const hidden = source.getPage(["hidden-rt"]);
        expect(hidden?.readingTime).toBeUndefined();
    });
});

describe("checkDocsLinks", () => {
    const createFixture = () =>
        createDocsSource({
            baseUrl: "/docs",
            pages: [
                {
                    filePath: "index.mdx",
                    frontmatter: { title: "Home" },
                    toc: [{ id: "overview", title: "Overview", depth: 2 }],
                    markdown: [
                        "See [getting started](./guides/getting-started) and [valid anchor](./guides/getting-started#install).",
                        "Also [self](#overview) and [external](https://example.com/404).",
                        "Code ignored: `[broken](./nope)`",
                        "```md",
                        "[also-ignored](./does-not-exist)",
                        "```",
                        "Broken page: [missing](./guides/missing-page).",
                        "Broken anchor: [bad-anchor](/docs/guides/getting-started#nonexistent).",
                        'JSX broken: <Link href="/docs/unknown">Unknown</Link>',
                        "Non-docs route ignored: [home](/changelog).",
                    ].join("\n"),
                    load: async () => ({}),
                },
                {
                    filePath: "guides/getting-started.mdx",
                    frontmatter: { title: "Getting Started" },
                    toc: [{ id: "install", title: "Install", depth: 2 }],
                    markdown: "Back to [home](../index.mdx#overview).",
                    load: async () => ({}),
                },
            ],
        });

    it("detects missing pages and missing anchors with line numbers while ignoring external and code links", () => {
        const broken = checkDocsLinks(createFixture());
        expect(broken).toEqual([
            {
                filePath: "index.mdx",
                pageUrl: "/docs",
                href: "./guides/missing-page",
                line: 7,
                reason: "missing-page",
            },
            {
                filePath: "index.mdx",
                pageUrl: "/docs",
                href: "/docs/guides/getting-started#nonexistent",
                line: 8,
                reason: "missing-anchor",
            },
            {
                filePath: "index.mdx",
                pageUrl: "/docs",
                href: "/docs/unknown",
                line: 9,
                reason: "missing-page",
            },
        ]);

        const report = formatBrokenLinks(broken);
        expect(report).toContain("Found 3 broken internal links:");
        expect(report).toContain("index.mdx:7 -> ./guides/missing-page");
        expect(report).toContain("missing heading anchor");
    });

    it("respects ignore patterns and onBrokenLinks: 'ignore'", () => {
        const source = createFixture();
        const filtered = checkDocsLinks(source, {
            ignore: ["/docs/unknown", /missing-page/],
        });
        expect(filtered).toHaveLength(1);
        expect(filtered[0]?.reason).toBe("missing-anchor");

        expect(checkDocsLinks(source, { onBrokenLinks: "ignore" })).toEqual([]);
    });
});
