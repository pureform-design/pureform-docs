import { humanizeSlug } from "./schemas.js";
import type {
    DocsPage,
    MetaJson,
    PageTreeFolder,
    PageTreeItem,
    PageTreeNode,
    PageTreeRoot,
    PageTreeSeparator,
} from "./types.js";

const SEPARATOR_RE = /^---(.*)---$/;
const EXTERNAL_LINK_RE = /^\[([^\]]+)\]\(([^)]+)\)$/;

interface DirectoryBucket<TModule> {
    readonly slug: string;
    readonly pathKey: string;
    indexPage?: DocsPage<TModule> | undefined;
    readonly pages: Map<string, DocsPage<TModule>>;
    readonly folders: Map<string, DirectoryBucket<TModule>>;
}

function createBucket<TModule>(
    slug: string,
    pathKey: string,
): DirectoryBucket<TModule> {
    return {
        slug,
        pathKey,
        pages: new Map(),
        folders: new Map(),
    };
}

function makePageItem<TModule>(page: DocsPage<TModule>): PageTreeItem {
    return {
        type: "page",
        name: page.data.title,
        url: page.url,
        ...(page.data.description !== undefined
            ? { description: page.data.description }
            : {}),
        ...(page.data.icon !== undefined ? { icon: page.data.icon } : {}),
    };
}

function parseSeparator(entry: string): PageTreeSeparator | undefined {
    const match = SEPARATOR_RE.exec(entry.trim());
    if (!match) return undefined;
    const label = match[1]?.trim();
    return {
        type: "separator",
        ...(label ? { name: label } : {}),
    };
}

function parseExternalLink(entry: string): PageTreeItem | undefined {
    const match = EXTERNAL_LINK_RE.exec(entry.trim());
    if (!match) return undefined;
    const name = match[1]?.trim();
    const url = match[2]?.trim();
    if (!name || !url) return undefined;
    return {
        type: "page",
        name,
        url,
        external: true,
    };
}

function buildFolderNode<TModule>(
    bucket: DirectoryBucket<TModule>,
    metas: ReadonlyMap<string, MetaJson>,
): PageTreeFolder {
    const meta = metas.get(bucket.pathKey);
    const children = buildChildren(bucket, metas, false);
    const indexItem = bucket.indexPage
        ? makePageItem(bucket.indexPage)
        : undefined;
    const name =
        meta?.title ??
        bucket.indexPage?.data.title ??
        humanizeSlug(bucket.slug);

    return {
        type: "folder",
        name,
        ...(meta?.description !== undefined
            ? { description: meta.description }
            : {}),
        ...(meta?.icon !== undefined ? { icon: meta.icon } : {}),
        ...(meta?.root !== undefined ? { root: meta.root } : {}),
        ...(meta?.defaultOpen !== undefined
            ? { defaultOpen: meta.defaultOpen }
            : {}),
        ...(meta?.collapsible !== undefined
            ? { collapsible: meta.collapsible }
            : {}),
        ...(indexItem !== undefined ? { index: indexItem } : {}),
        children,
    };
}

function buildChildren<TModule>(
    bucket: DirectoryBucket<TModule>,
    metas: ReadonlyMap<string, MetaJson>,
    isRoot: boolean,
): readonly PageTreeNode[] {
    const meta = metas.get(bucket.pathKey);
    const excluded = new Set<string>();
    const explicitlyPlaced = new Set<string>();

    const entries = meta?.pages;
    if (entries) {
        for (const rawEntry of entries) {
            const trimmed = rawEntry.trim();
            if (trimmed.startsWith("!")) {
                excluded.add(trimmed.slice(1).trim());
            }
        }
    }

    const resolveKey = (key: string): PageTreeNode | undefined => {
        if (excluded.has(key)) return undefined;
        if (key === "index" && isRoot && bucket.indexPage) {
            return makePageItem(bucket.indexPage);
        }
        const page = bucket.pages.get(key);
        if (page) return makePageItem(page);
        const subfolder = bucket.folders.get(key);
        if (subfolder) return buildFolderNode(subfolder, metas);
        return undefined;
    };

    const allKeys: string[] = [];
    if (isRoot && bucket.indexPage) {
        allKeys.push("index");
    }
    for (const key of bucket.pages.keys()) {
        allKeys.push(key);
    }
    for (const key of bucket.folders.keys()) {
        if (!bucket.pages.has(key)) {
            allKeys.push(key);
        }
    }
    allKeys.sort((a, b) => {
        if (a === "index") return -1;
        if (b === "index") return 1;
        return a.localeCompare(b);
    });

    if (!entries) {
        const nodes: PageTreeNode[] = [];
        for (const key of allKeys) {
            const node = resolveKey(key);
            if (node) nodes.push(node);
        }
        return nodes;
    }

    for (const rawEntry of entries) {
        const trimmed = rawEntry.trim();
        if (
            trimmed === "..." ||
            trimmed.startsWith("!") ||
            SEPARATOR_RE.test(trimmed) ||
            EXTERNAL_LINK_RE.test(trimmed)
        ) {
            continue;
        }
        explicitlyPlaced.add(trimmed);
    }

    const remainingKeys = allKeys.filter(
        (key) => !excluded.has(key) && !explicitlyPlaced.has(key),
    );

    const nodes: PageTreeNode[] = [];
    let restInserted = false;

    for (const rawEntry of entries) {
        const trimmed = rawEntry.trim();
        if (!trimmed || trimmed.startsWith("!")) continue;

        if (trimmed === "...") {
            if (!restInserted) {
                restInserted = true;
                for (const key of remainingKeys) {
                    const node = resolveKey(key);
                    if (node) nodes.push(node);
                }
            }
            continue;
        }

        const sep = parseSeparator(trimmed);
        if (sep) {
            nodes.push(sep);
            continue;
        }

        const ext = parseExternalLink(trimmed);
        if (ext) {
            nodes.push(ext);
            continue;
        }

        const node = resolveKey(trimmed);
        if (node) nodes.push(node);
    }

    return nodes;
}

export interface BuildPageTreeOptions {
    readonly rootName?: string | undefined;
}

export function buildPageTree<TModule>(
    pages: readonly DocsPage<TModule>[],
    metas: ReadonlyMap<string, MetaJson>,
    options: BuildPageTreeOptions = {},
): PageTreeRoot {
    const rootBucket = createBucket<TModule>("", "");

    for (const page of pages) {
        if (page.slugs.length === 0) {
            rootBucket.indexPage = page;
            continue;
        }

        const isIndexFile = /(?:^|\/)index\.mdx?$/i.test(page.filePath);
        const dirSlugs = isIndexFile ? page.slugs : page.slugs.slice(0, -1);
        const leafSlug = isIndexFile ? undefined : page.slugs.at(-1);

        let current = rootBucket;
        const traversed: string[] = [];
        for (const seg of dirSlugs) {
            traversed.push(seg);
            const pathKey = traversed.join("/");
            let next = current.folders.get(seg);
            if (!next) {
                next = createBucket<TModule>(seg, pathKey);
                current.folders.set(seg, next);
            }
            current = next;
        }

        if (isIndexFile) {
            current.indexPage = page;
        } else if (leafSlug !== undefined) {
            current.pages.set(leafSlug, page);
        }
    }

    const rootMeta = metas.get("");
    const children = buildChildren(rootBucket, metas, true);

    return {
        name: rootMeta?.title ?? options.rootName ?? "Docs",
        children,
    };
}
