import type {
    BreadcrumbItem,
    PageTreeFolder,
    PageTreeItem,
    PageTreeNode,
    PageTreeRoot,
    SidebarTab,
} from "./types.js";

export function normalizeUrl(url: string): string {
    if (url === "/") return "/";
    return url.replace(/\/+$/, "") || "/";
}

export function isActiveUrl(
    currentUrl: string,
    targetUrl: string,
    nested = false,
): boolean {
    const current = normalizeUrl(currentUrl);
    const target = normalizeUrl(targetUrl);
    if (current === target) return true;
    if (!nested || target === "/") return false;
    return current.startsWith(`${target}/`);
}

export function flattenTree(
    tree: PageTreeRoot | readonly PageTreeNode[],
): readonly PageTreeItem[] {
    const nodes = Array.isArray(tree) ? tree : (tree as PageTreeRoot).children;
    const items: PageTreeItem[] = [];

    const visit = (list: readonly PageTreeNode[]) => {
        for (const node of list) {
            if (node.type === "page") {
                if (!node.external) items.push(node);
            } else if (node.type === "folder") {
                if (node.index && !node.index.external) {
                    items.push(node.index);
                }
                visit(node.children);
            }
        }
    };

    visit(nodes);
    return items;
}

export function findBreadcrumbs(
    tree: PageTreeRoot,
    url: string,
): readonly BreadcrumbItem[] {
    const target = normalizeUrl(url);

    const search = (
        nodes: readonly PageTreeNode[],
    ): BreadcrumbItem[] | undefined => {
        for (const node of nodes) {
            if (node.type === "page") {
                if (!node.external && normalizeUrl(node.url) === target) {
                    return [{ name: node.name, url: node.url }];
                }
            } else if (node.type === "folder") {
                if (
                    node.index &&
                    !node.index.external &&
                    normalizeUrl(node.index.url) === target
                ) {
                    return [{ name: node.name, url: node.index.url }];
                }
                const childMatch = search(node.children);
                if (childMatch) {
                    return [
                        {
                            name: node.name,
                            ...(node.index
                                ? { url: node.index.url }
                                : { url: undefined }),
                        },
                        ...childMatch,
                    ];
                }
            }
        }
        return undefined;
    };

    return search(tree.children) ?? [];
}

export function findNeighbour(
    tree: PageTreeRoot,
    url: string,
): {
    readonly previous?: PageTreeItem | undefined;
    readonly next?: PageTreeItem | undefined;
} {
    const target = normalizeUrl(url);
    const flat = flattenTree(tree);
    const idx = flat.findIndex((item) => normalizeUrl(item.url) === target);
    if (idx === -1) return {};

    const previous = idx > 0 ? flat[idx - 1] : undefined;
    const next = idx < flat.length - 1 ? flat[idx + 1] : undefined;
    return {
        ...(previous ? { previous } : {}),
        ...(next ? { next } : {}),
    };
}

function collectFolderUrls(folder: PageTreeFolder): Set<string> {
    const urls = new Set<string>();
    if (folder.index && !folder.index.external) {
        urls.add(normalizeUrl(folder.index.url));
    }
    for (const item of flattenTree(folder.children)) {
        urls.add(normalizeUrl(item.url));
    }
    return urls;
}

export function getSidebarTabs(tree: PageTreeRoot): readonly SidebarTab[] {
    const tabs: SidebarTab[] = [];

    const visit = (nodes: readonly PageTreeNode[]) => {
        for (const node of nodes) {
            if (node.type !== "folder") continue;
            if (node.root) {
                const urls = collectFolderUrls(node);
                const firstUrl =
                    node.index?.url ?? flattenTree(node.children)[0]?.url;
                if (firstUrl) {
                    tabs.push({
                        title: node.name,
                        ...(node.description !== undefined
                            ? { description: node.description }
                            : {}),
                        ...(node.icon !== undefined ? { icon: node.icon } : {}),
                        url: firstUrl,
                        urls,
                        tree: {
                            name: node.name,
                            children: node.children,
                        },
                    });
                }
            } else {
                visit(node.children);
            }
        }
    };

    visit(tree.children);
    return tabs;
}
