import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { ReadingTime } from "@pureform-docs/core";
import {
    createHeadingSlugger,
    type MdxHrefRewriter,
    type TocEntry,
} from "@pureform-mdx/core";
import { mdxToMarkdown } from "@pureform-mdx/core/markdown";

export interface DiscoverDocsOptions {
    /**
     * Rewrite internal links in emitted Markdown to `.md` (default `true`),
     * disable rewriting (`false`), or supply a custom `MdxHrefRewriter`.
     */
    readonly rewriteLinksToMd?: boolean | MdxHrefRewriter | undefined;
}

export interface DiscoveredPage {
    readonly absolutePath: string;
    /** POSIX relative path from docs root, e.g. `"guides/routing.mdx"`. */
    readonly filePath: string;
    readonly frontmatter: Readonly<Record<string, unknown>>;
    readonly toc: readonly TocEntry[];
    readonly markdown: string;
    readonly readingTime?: ReadingTime | undefined;
    readonly lastModified?: string | undefined;
    readonly editUrl?: string | undefined;
    readonly ogImage?: string | undefined;
}

export interface DiscoveredMeta {
    readonly absolutePath: string;
    readonly filePath: string;
    readonly rawJson: string;
}

export interface DiscoveredDocs {
    readonly pages: readonly DiscoveredPage[];
    readonly metas: readonly DiscoveredMeta[];
}

const HEADING_RE = /^(#{2,6})\s+(.+?)\s*#*$/;
const FENCE_RE = /^(`{3,}|~{3,})/;

export function extractTocFromMarkdown(markdown: string): readonly TocEntry[] {
    const slugger = createHeadingSlugger();
    const entries: TocEntry[] = [];
    const lines = markdown.split(/\r?\n/);
    let inFence = false;

    for (const line of lines) {
        if (FENCE_RE.test(line.trim())) {
            inFence = !inFence;
            continue;
        }
        if (inFence) continue;
        const match = HEADING_RE.exec(line.trim());
        if (!match) continue;
        const hashes = match[1];
        const rawTitle = match[2];
        if (!hashes || !rawTitle) continue;
        const title = rawTitle
            .replace(/`([^`]+)`/g, "$1")
            .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
            .replace(/[*_~]+/g, "")
            .trim();
        if (!title) continue;
        entries.push({
            id: slugger.slug(title),
            title,
            depth: hashes.length,
        });
    }

    return entries;
}

function toPosix(filePath: string): string {
    return filePath.split(sep).join("/");
}

function walkDir(currentDir: string, files: string[]): void {
    const entries = readdirSync(currentDir).sort();
    for (const entry of entries) {
        if (entry.startsWith(".") || entry === "node_modules") continue;
        const full = join(currentDir, entry);
        const stat = statSync(full);
        if (stat.isDirectory()) {
            walkDir(full, files);
        } else if (stat.isFile()) {
            files.push(full);
        }
    }
}

export function discoverDocsFiles(
    docsDir: string,
    options: DiscoverDocsOptions = {},
): DiscoveredDocs {
    const allFiles: string[] = [];
    walkDir(docsDir, allFiles);

    const pages: DiscoveredPage[] = [];
    const metas: DiscoveredMeta[] = [];

    for (const absolutePath of allFiles) {
        const rel = toPosix(relative(docsDir, absolutePath));
        if (/(?:^|\/)meta\.json$/i.test(rel)) {
            metas.push({
                absolutePath,
                filePath: rel,
                rawJson: readFileSync(absolutePath, "utf8"),
            });
            continue;
        }

        if (/\.(mdx|md)$/i.test(rel)) {
            const raw = readFileSync(absolutePath, "utf8");
            const { frontmatter, markdown } = mdxToMarkdown(
                raw,
                options.rewriteLinksToMd !== undefined
                    ? { rewriteLinksToMd: options.rewriteLinksToMd }
                    : undefined,
            );
            const toc = extractTocFromMarkdown(markdown);
            pages.push({
                absolutePath,
                filePath: rel,
                frontmatter,
                toc,
                markdown,
            });
        }
    }

    return { pages, metas };
}
