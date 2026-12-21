import {
    createDocsSource,
    extractLocaleFromSegments,
    extractVersionFromSegments,
    humanizeSlug,
    parseMetaJson,
    type I18nConfig,
    type MetaJson,
    type PageTreeFolder,
    type PageTreeNode,
    type VersionsConfig,
} from "@pureform-docs/core";

import {
    extractTocFromMarkdown,
    type DiscoveredDocs,
    type DiscoveredPage,
} from "./discover.js";

export const VIRTUAL_AUTO_INDEX_PREFIX = "/@pureform-docs/auto-index/";

export interface AutoIndexOptions {
    readonly baseUrl: string;
    readonly title?: string | undefined;
    readonly i18n?: I18nConfig | undefined;
    readonly versions?: VersionsConfig | undefined;
    readonly autoIndex: boolean;
}

export interface AutoIndexResult {
    readonly pages: readonly DiscoveredPage[];
    readonly virtualModules: ReadonlyMap<string, string>;
}

function escapeMdxText(text: string): string {
    return text
        .split(/(`[^`]*`)/g)
        .map((segment, idx) =>
            idx % 2 === 1
                ? segment
                : segment
                      .replace(/&/g, "&amp;")
                      .replace(/</g, "&lt;")
                      .replace(/>/g, "&gt;")
                      .replace(/\{/g, "&#123;")
                      .replace(/\}/g, "&#125;"),
        )
        .join("");
}

function escapeMarkdownLinkLabel(text: string): string {
    return escapeMdxText(text).replace(/\[/g, "\\[").replace(/\]/g, "\\]");
}

function metaFileToDir(filePath: string): string {
    return filePath.replace(/(?:^|\/)meta\.json$/i, "");
}

function pageFileToDir(filePath: string): string {
    const idx = filePath.lastIndexOf("/");
    return idx === -1 ? "" : filePath.slice(0, idx);
}

function isIndexFile(filePath: string): boolean {
    const base = filePath.slice(filePath.lastIndexOf("/") + 1);
    return /^index\.(mdx|md)$/i.test(base);
}

function isRootOrLocaleRoot(
    dirPath: string,
    i18n?: I18nConfig,
    versions?: VersionsConfig,
): boolean {
    if (!dirPath) return true;
    const segments = dirPath.split("/").filter(Boolean);
    const afterLocale = i18n
        ? extractLocaleFromSegments(segments, i18n).rest
        : segments;
    if (afterLocale.length === 0) return true;
    const afterVersion = versions
        ? extractVersionFromSegments(afterLocale, versions).rest
        : afterLocale;
    return afterVersion.length === 0;
}

function renderFolderMdxBody(children: readonly PageTreeNode[]): string {
    const lines: string[] = [];
    let inList = false;

    for (const node of children) {
        if (node.type === "separator") {
            if (node.name) {
                if (lines.length > 0) lines.push("");
                lines.push(`## ${escapeMdxText(node.name)}`);
                lines.push("");
                inList = false;
            }
            continue;
        }

        if (node.type === "page") {
            const label = escapeMarkdownLinkLabel(node.name);
            const desc = node.description
                ? ` — ${escapeMdxText(node.description)}`
                : "";
            lines.push(`- [${label}](${node.url})${desc}`);
            inList = true;
            continue;
        }

        if (node.index) {
            const label = escapeMarkdownLinkLabel(node.name);
            const desc = node.description
                ? ` — ${escapeMdxText(node.description)}`
                : node.index.description
                  ? ` — ${escapeMdxText(node.index.description)}`
                  : "";
            lines.push(`- [${label}](${node.index.url})${desc}`);
            inList = true;
        }
    }

    if (inList) {
        lines.push("");
    }
    return lines.join("\n").trim() + "\n";
}

function collectFoldersByIndexUrl(
    nodes: readonly PageTreeNode[],
    out: Map<string, PageTreeFolder>,
): void {
    for (const node of nodes) {
        if (node.type !== "folder") continue;
        if (node.index) {
            out.set(node.index.url, node);
        }
        collectFoldersByIndexUrl(node.children, out);
    }
}

export function buildAutoIndexPages(
    discovered: DiscoveredDocs,
    options: AutoIndexOptions,
): AutoIndexResult {
    const metaByDir = new Map<string, MetaJson>();
    for (const meta of discovered.metas) {
        metaByDir.set(
            metaFileToDir(meta.filePath),
            parseMetaJson(meta.rawJson, meta.filePath),
        );
    }

    const explicitIndexDirs = new Set<string>();
    const candidateDirs = new Set<string>();

    for (const page of discovered.pages) {
        const dir = pageFileToDir(page.filePath);
        if (isIndexFile(page.filePath)) {
            explicitIndexDirs.add(dir);
        }
        if (dir) {
            const parts = dir.split("/");
            for (let i = 1; i <= parts.length; i++) {
                const ancestor = parts.slice(0, i).join("/");
                if (
                    !isRootOrLocaleRoot(
                        ancestor,
                        options.i18n,
                        options.versions,
                    )
                ) {
                    candidateDirs.add(ancestor);
                }
            }
        }
    }

    const autoIndexDirs: string[] = [];
    for (const dir of [...candidateDirs].sort()) {
        if (explicitIndexDirs.has(dir)) continue;
        const meta = metaByDir.get(dir);
        const enabled = meta?.index ?? options.autoIndex;
        if (enabled) {
            autoIndexDirs.push(dir);
        }
    }

    if (autoIndexDirs.length === 0) {
        return {
            pages: discovered.pages,
            virtualModules: new Map(),
        };
    }

    const placeholderPages = autoIndexDirs.map((dir) => {
        const meta = metaByDir.get(dir);
        const folderSlug = dir.slice(dir.lastIndexOf("/") + 1);
        const title = meta?.title ?? humanizeSlug(folderSlug);
        const frontmatter: Record<string, unknown> = {
            title,
            ...(meta?.description !== undefined
                ? { description: meta.description }
                : {}),
            ...(meta?.icon !== undefined ? { icon: meta.icon } : {}),
        };
        return {
            dir,
            filePath: `${dir}/index.mdx`,
            virtualId: `${VIRTUAL_AUTO_INDEX_PREFIX}${dir}/index.mdx`,
            frontmatter,
        };
    });

    const preliminarySource = createDocsSource({
        baseUrl: options.baseUrl,
        ...(options.title !== undefined ? { title: options.title } : {}),
        ...(options.i18n !== undefined ? { i18n: options.i18n } : {}),
        ...(options.versions !== undefined
            ? { versions: options.versions }
            : {}),
        pages: [
            ...discovered.pages.map((p) => ({
                filePath: p.filePath,
                frontmatter: p.frontmatter,
                toc: p.toc,
                markdown: p.markdown,
                load: async () => ({}),
            })),
            ...placeholderPages.map((p) => ({
                filePath: p.filePath,
                frontmatter: p.frontmatter,
                toc: [],
                markdown: "",
                load: async () => ({}),
            })),
        ],
        metas: discovered.metas.map((m) => ({
            filePath: m.filePath,
            data: m.rawJson,
        })),
    });

    const foldersByUrl = new Map<string, PageTreeFolder>();
    const languages = preliminarySource.getLanguages();
    const trees =
        languages.length > 0
            ? languages.map((lang) => preliminarySource.getPageTree(lang))
            : [preliminarySource.getPageTree()];
    for (const tree of trees) {
        collectFoldersByIndexUrl(tree.children, foldersByUrl);
    }

    const pageByFilePath = new Map<string, { readonly url: string }>();
    const allPreliminaryPages =
        languages.length > 0
            ? languages.flatMap((lang) => preliminarySource.getPages(lang))
            : preliminarySource.getPages();
    for (const page of allPreliminaryPages) {
        pageByFilePath.set(page.filePath, page);
    }

    const generatedPages: DiscoveredPage[] = [];
    const virtualModules = new Map<string, string>();

    for (const placeholder of placeholderPages) {
        const resolved = pageByFilePath.get(placeholder.filePath);
        const folder = resolved ? foldersByUrl.get(resolved.url) : undefined;
        const body = folder ? renderFolderMdxBody(folder.children) : "";
        const toc = extractTocFromMarkdown(body);
        const title = String(placeholder.frontmatter.title);
        const description =
            typeof placeholder.frontmatter.description === "string"
                ? placeholder.frontmatter.description
                : undefined;
        const markdown = [
            `# ${title}`,
            ...(description ? ["", description] : []),
            ...(body.trim() ? ["", body.trim()] : []),
            "",
        ].join("\n");

        virtualModules.set(placeholder.virtualId, body);
        generatedPages.push({
            absolutePath: placeholder.virtualId,
            filePath: placeholder.filePath,
            frontmatter: placeholder.frontmatter,
            toc,
            markdown,
        });
    }

    return {
        pages: [...discovered.pages, ...generatedPages],
        virtualModules,
    };
}
