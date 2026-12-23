import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import {
    createCodeCiteMarkdownHandlers,
    expandCodeCiteDirectives,
    stripCodeCiteForToc,
    type CodeCiteCheckOptions,
    type EditSourceConfig,
    type ReadingTime,
    type ResolvedEditSource,
} from "@pureform-docs/core";
import {
    createHeadingSlugger,
    type MdxHrefRewriter,
    type TocEntry,
} from "@pureform-mdx/core";
import {
    mdxToMarkdown,
    type MdxDowngradeHandler,
} from "@pureform-mdx/core/markdown";

import { getGitRepoContext } from "./git.js";

export interface CodeCiteValidateOptions extends CodeCiteCheckOptions {
    /**
     * Custom or overriding Tree-sitter `.wasm` grammar paths keyed by file
     * extension (e.g. `{ ".zig": "/abs/path/tree-sitter-zig.wasm" }`).
     */
    readonly grammars?: Readonly<Record<string, string>> | undefined;
}

export interface CodeLinksOptions {
    /**
     * Pin expanded `<CodeCite>` / `code:cite` URLs to a specific commit SHA.
     * Defaults to the current git `HEAD` commit SHA; pass `false` to use the
     * configured `branch` instead of pinning to a commit.
     */
    readonly commit?: string | false | undefined;
    /**
     * Override the provider/repository configuration used for hidden code links.
     * Defaults to `editSource`, falling back to the repository's git `origin`
     * remote (with GitHub as default provider).
     */
    readonly editSource?: EditSourceConfig | undefined;
    /**
     * Validate `<CodeCite>` and `code:cite` paths, line ranges, symbols, and
     * commits during `buildStart`. Defaults to `true` (`{ onInvalidCite: "warn" }`).
     */
    readonly validate?: boolean | CodeCiteValidateOptions | undefined;
}

export interface DiscoverDocsOptions {
    /**
     * Rewrite internal links in emitted Markdown to `.md` (default `true`),
     * disable rewriting (`false`), or supply a custom `MdxHrefRewriter`.
     */
    readonly rewriteLinksToMd?: boolean | MdxHrefRewriter | undefined;
    /** Optional edit source config used to auto-resolve `<CodeCite path="..." />` URLs. */
    readonly editSource?: EditSourceConfig | undefined;
    /** Options for hidden code link expansion (`<CodeCite>`, `{/* code:cite *\/}`). */
    readonly codeLinks?: CodeLinksOptions | undefined;
}

export interface DiscoveredPage {
    readonly absolutePath: string;
    /** POSIX relative path from docs root, e.g. `"guides/routing.mdx"`. */
    readonly filePath: string;
    /** Repo-relative POSIX path, e.g. `"apps/docs/content/docs/guides/routing.mdx"`. */
    readonly pageRepoPath?: string | undefined;
    /** Raw MDX/Markdown source used for build-time `<CodeCite>` validation. */
    readonly rawSource?: string | undefined;
    readonly frontmatter: Readonly<Record<string, unknown>>;
    readonly toc: readonly TocEntry[];
    readonly markdown: string;
    readonly readingTime?: ReadingTime | undefined;
    readonly lastModified?: string | undefined;
    readonly editUrl?: string | undefined;
    readonly editSource?: ResolvedEditSource | undefined;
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
    readonly repoRoot?: string | undefined;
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

    const gitRepo = getGitRepoContext(docsDir);
    const citeEditSource =
        options.codeLinks?.editSource ??
        options.editSource ??
        gitRepo?.inferredEditSource;
    const citeCommit =
        options.codeLinks?.commit === false
            ? undefined
            : (options.codeLinks?.commit ?? gitRepo?.commit);
    const docsPrefix = gitRepo?.docsPrefix ?? "";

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
            const pageRepoPath = docsPrefix ? `${docsPrefix}/${rel}` : rel;
            const codeCiteOptions = {
                editSource: citeEditSource,
                commit: citeCommit,
                pageRepoPath,
            };
            const codeCiteHandlers = createCodeCiteMarkdownHandlers(
                codeCiteOptions,
            ) as unknown as Record<string, MdxDowngradeHandler>;
            const expandedForMarkdown = expandCodeCiteDirectives(
                raw,
                codeCiteOptions,
            );
            const { frontmatter, markdown } = mdxToMarkdown(
                expandedForMarkdown,
                {
                    ...(options.rewriteLinksToMd !== undefined
                        ? { rewriteLinksToMd: options.rewriteLinksToMd }
                        : {}),
                    handlers: codeCiteHandlers,
                },
            );
            const visibleMarkdown =
                expandedForMarkdown === raw &&
                !/<(?:LlmOnly|CodeCite)\b/.test(raw)
                    ? markdown
                    : mdxToMarkdown(stripCodeCiteForToc(raw)).markdown;
            const toc = extractTocFromMarkdown(visibleMarkdown);
            pages.push({
                absolutePath,
                filePath: rel,
                pageRepoPath,
                rawSource: raw,
                frontmatter,
                toc,
                markdown,
            });
        }
    }

    return {
        pages,
        metas,
        ...(gitRepo?.repoRoot ? { repoRoot: gitRepo.repoRoot } : {}),
    };
}
