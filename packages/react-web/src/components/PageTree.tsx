"use client";

import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
} from "@pureform-docs/core";
import { Tree } from "@pureform/react-web/tree";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

function findScrollContainer(element: HTMLElement): HTMLElement | null {
    let parent = element.parentElement;
    while (
        parent &&
        parent !== document.body &&
        parent !== document.documentElement
    ) {
        const { overflowY } = getComputedStyle(parent);
        if (
            overflowY === "auto" ||
            overflowY === "scroll" ||
            overflowY === "overlay"
        ) {
            return parent;
        }
        parent = parent.parentElement;
    }
    return null;
}

interface SavedScrollPosition {
    readonly container: HTMLElement | null;
    readonly top: number;
    readonly left: number;
    readonly windowTop: number;
    readonly windowLeft: number;
}

function captureScrollPosition(element: HTMLElement): SavedScrollPosition {
    const container = findScrollContainer(element);
    return {
        container,
        top: container ? container.scrollTop : 0,
        left: container ? container.scrollLeft : 0,
        windowTop: window.scrollY,
        windowLeft: window.scrollX,
    };
}

function restoreScrollPosition(saved: SavedScrollPosition): void {
    const { container, top, left, windowTop, windowLeft } = saved;
    if (container) {
        if (container.scrollTop !== top || container.scrollLeft !== left) {
            if (typeof container.scrollTo === "function") {
                container.scrollTo({ top, left, behavior: "instant" });
            }
            container.scrollTop = top;
            container.scrollLeft = left;
        }
    }
    if (window.scrollY !== windowTop || window.scrollX !== windowLeft) {
        window.scrollTo({
            top: windowTop,
            left: windowLeft,
            behavior: "instant",
        });
    }
}

function isElementVisible(
    element: HTMLElement,
    container: HTMLElement | null,
): boolean {
    const rect = element.getBoundingClientRect();
    if (
        rect.top === 0 &&
        rect.bottom === 0 &&
        rect.left === 0 &&
        rect.right === 0
    ) {
        return true;
    }
    if (container) {
        const containerRect = container.getBoundingClientRect();
        return (
            rect.top >= containerRect.top && rect.bottom <= containerRect.bottom
        );
    }
    const viewportHeight =
        window.innerHeight || document.documentElement.clientHeight;
    return rect.top >= 0 && rect.bottom <= viewportHeight;
}

function prefersReducedMotion(): boolean {
    return (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

function scrollActiveItemIntoView(root: HTMLElement | null): void {
    if (!root) return;
    const active = root.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active || typeof active.scrollIntoView !== "function") return;
    const container = findScrollContainer(active);
    if (!isElementVisible(active, container)) {
        active.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "nearest",
            inline: "nearest",
        });
    }
}

const PAGE_TREE_SLOTS = {
    root: "pf-docs-tree",
    node: "pf-docs-tree-node",
    separator: "pf-docs-tree-separator",
    link: "pf-docs-tree-link",
    folderRow: "pf-docs-tree-folder-row",
    folderTrigger: "pf-docs-tree-folder-trigger",
    folderToggle: "pf-docs-tree-folder-toggle",
} as const;

export interface PageTreeViewProps {
    readonly nodes: readonly PageTreeNode[];
    readonly depth?: number;
}

interface DocsTreeNode {
    readonly value: string;
    readonly label: string;
    readonly textValue: string;
    readonly children?: readonly DocsTreeNode[] | undefined;
}

type BuiltEntry =
    | {
          readonly kind: "separator";
          readonly key: string;
          readonly name: string | undefined;
      }
    | {
          readonly kind: "page";
          readonly key: string;
          readonly page: PageTreeItem;
          readonly treeNode: DocsTreeNode;
          readonly indexPath: number[];
      }
    | {
          readonly kind: "folder";
          readonly key: string;
          readonly folder: PageTreeFolder;
          readonly treeNode: DocsTreeNode;
          readonly indexPath: number[];
          readonly children: readonly BuiltEntry[];
      };

interface BuiltTree {
    readonly treeItems: readonly DocsTreeNode[];
    readonly entries: readonly BuiltEntry[];
    readonly defaultExpanded: readonly string[];
    readonly lockedExpanded: readonly string[];
    readonly urlNodes: readonly {
        readonly value: string;
        readonly url: string;
        readonly external?: boolean | undefined;
        readonly ancestors: readonly string[];
    }[];
}

function buildPageTreeData(
    nodes: readonly PageTreeNode[],
    parentPath: readonly number[] = [],
    ancestorValues: readonly string[] = [],
): BuiltTree {
    const treeItems: DocsTreeNode[] = [];
    const entries: BuiltEntry[] = [];
    const defaultExpanded: string[] = [];
    const lockedExpanded: string[] = [];
    const urlNodes: {
        readonly value: string;
        readonly url: string;
        readonly external?: boolean | undefined;
        readonly ancestors: readonly string[];
    }[] = [];

    let treeIdx = 0;

    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]!;
        if (node.type === "separator") {
            entries.push({
                kind: "separator",
                key: `sep-${parentPath.join(".")}-${i}-${node.name ?? ""}`,
                name: node.name,
            });
            continue;
        }

        const indexPath = [...parentPath, treeIdx++];

        if (node.type === "page") {
            const treeNode: DocsTreeNode = {
                value: node.url,
                label: node.name,
                textValue: node.name,
            };
            treeItems.push(treeNode);
            urlNodes.push({
                value: treeNode.value,
                url: node.url,
                external: node.external,
                ancestors: ancestorValues,
            });
            entries.push({
                kind: "page",
                key: `page-${indexPath.join(".")}-${node.url}`,
                page: node,
                treeNode,
                indexPath,
            });
            continue;
        }

        const value =
            node.index?.url ?? `folder:${indexPath.join(".")}:${node.name}`;
        const childData = buildPageTreeData(node.children, indexPath, [
            ...ancestorValues,
            value,
        ]);
        const treeNode: DocsTreeNode = {
            value,
            label: node.name,
            textValue: node.name,
            children: childData.treeItems,
        };
        treeItems.push(treeNode);
        if (node.index) {
            urlNodes.push({
                value,
                url: node.index.url,
                external: node.index.external,
                ancestors: ancestorValues,
            });
        }
        urlNodes.push(...childData.urlNodes);
        if (node.defaultOpen !== false || node.collapsible === false) {
            defaultExpanded.push(value);
        }
        if (node.collapsible === false) {
            lockedExpanded.push(value);
        }
        defaultExpanded.push(...childData.defaultExpanded);
        lockedExpanded.push(...childData.lockedExpanded);
        entries.push({
            kind: "folder",
            key: `folder-${indexPath.join(".")}-${node.name}`,
            folder: node,
            treeNode,
            indexPath,
            children: childData.entries,
        });
    }

    return {
        treeItems,
        entries,
        defaultExpanded,
        lockedExpanded,
        urlNodes,
    };
}

/**
 * Recursive renderer for a `PageTree` node list powered by Pureform's `Tree`.
 */
export function PageTreeView(props: PageTreeViewProps): ReactNode {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname()();
    const Link = ctx.adapter.Link;
    const slots = useDocsSlots("docsPageTree", PAGE_TREE_SLOTS);

    const built = useMemo(() => buildPageTreeData(props.nodes), [props.nodes]);
    const treeRef = useRef<HTMLDivElement | null>(null);

    const activeAncestors = useMemo(() => {
        const ancestors = new Set<string>();
        for (const entry of built.urlNodes) {
            if (!entry.external && isActiveUrl(pathname, entry.url)) {
                for (const ancestor of entry.ancestors) {
                    ancestors.add(ancestor);
                }
            }
        }
        return [...ancestors];
    }, [built.urlNodes, pathname]);

    const [expandedValue, setExpandedValue] = useState<string[]>(() => [
        ...new Set([...built.defaultExpanded, ...activeAncestors]),
    ]);

    const selectedValue = useMemo(
        () =>
            built.urlNodes
                .filter(
                    (entry) =>
                        !entry.external && isActiveUrl(pathname, entry.url),
                )
                .map((entry) => entry.value),
        [built.urlNodes, pathname],
    );

    const effectiveExpanded = useMemo(() => {
        if (built.lockedExpanded.length === 0) return expandedValue;
        const merged = new Set(expandedValue);
        for (const value of built.lockedExpanded) {
            merged.add(value);
        }
        return [...merged];
    }, [expandedValue, built.lockedExpanded]);

    const pendingScrollRef = useRef(true);
    const pendingBranchScrollRef = useRef<SavedScrollPosition | null>(null);
    const pendingBranchScrollTimerRef = useRef<
        ReturnType<typeof setTimeout> | undefined
    >(undefined);

    const clearPendingBranchScroll = () => {
        pendingBranchScrollRef.current = null;
        if (pendingBranchScrollTimerRef.current !== undefined) {
            clearTimeout(pendingBranchScrollTimerRef.current);
            pendingBranchScrollTimerRef.current = undefined;
        }
    };

    // Pureform's tree-view focuses the outer branch treeitem without
    // preventScroll on branch-control clicks, which scrolls expanded branches
    // whose children extend past the sidebar viewport. Capture and restore the
    // scroll position around the branch-control click.
    // Cleanup uses a macrotask (not queueMicrotask) because real browser clicks
    // flush microtasks after each listener returns, which would clear the saved
    // position between capture and React's delegated click handler.
    useEffect(() => {
        const root = treeRef.current;
        if (!root) return;
        const onClickCapture = (event: MouseEvent) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            if (target.closest('[data-part="branch-indicator"]')) return;
            const control = target.closest<HTMLElement>(
                '[data-part="branch-control"]',
            );
            if (!control) return;
            clearPendingBranchScroll();
            const saved = captureScrollPosition(control);
            pendingBranchScrollRef.current = saved;
            pendingBranchScrollTimerRef.current = setTimeout(() => {
                if (pendingBranchScrollRef.current === saved) {
                    pendingBranchScrollRef.current = null;
                    pendingBranchScrollTimerRef.current = undefined;
                }
            }, 0);
        };
        root.addEventListener("click", onClickCapture, true);
        return () => {
            clearPendingBranchScroll();
            root.removeEventListener("click", onClickCapture, true);
        };
    }, []);

    const restoreBranchScroll = () => {
        const saved = pendingBranchScrollRef.current;
        if (!saved) return;
        clearPendingBranchScroll();
        restoreScrollPosition(saved);
    };

    useEffect(() => {
        pendingScrollRef.current = true;
        if (activeAncestors.length === 0) return;
        setExpandedValue((prev) => {
            const missing = activeAncestors.filter((id) => !prev.includes(id));
            return missing.length === 0 ? prev : [...prev, ...missing];
        });
    }, [pathname, activeAncestors]);

    useEffect(() => {
        if (!pendingScrollRef.current) return;
        const expandedSet = new Set(effectiveExpanded);
        if (activeAncestors.some((id) => !expandedSet.has(id))) {
            return;
        }
        pendingScrollRef.current = false;
        scrollActiveItemIntoView(treeRef.current);
    }, [pathname, activeAncestors, effectiveExpanded]);

    const toggleFolder = (value: string) => {
        setExpandedValue((prev) =>
            prev.includes(value)
                ? prev.filter((item) => item !== value)
                : [...prev, value],
        );
    };

    const renderEntries = (entries: readonly BuiltEntry[]): ReactNode =>
        entries.map((entry) => {
            if (entry.kind === "separator") {
                return (
                    <div
                        key={entry.key}
                        role="separator"
                        className={slots.separator}
                    >
                        {entry.name}
                    </div>
                );
            }

            if (entry.kind === "page") {
                const active =
                    !entry.page.external &&
                    isActiveUrl(pathname, entry.page.url);
                const icon =
                    entry.page.icon && ctx.iconResolver
                        ? ctx.iconResolver(entry.page.icon)
                        : null;
                const linkProps = {
                    href: entry.page.url,
                    external: entry.page.external,
                    ...(entry.page.external ? {} : { prefetch: ctx.prefetch }),
                } as Record<string, unknown>;

                return (
                    <Tree.Item
                        key={entry.key}
                        as={Link}
                        className={slots.node}
                        node={entry.treeNode}
                        indexPath={entry.indexPath}
                        aria-current={active ? "page" : undefined}
                        onClick={() => ctx.setSidebarOpen(false)}
                        {...linkProps}
                    >
                        {icon ? <Tree.Leading>{icon}</Tree.Leading> : null}
                        <Tree.Text>{entry.page.name}</Tree.Text>
                        {entry.page.external ? (
                            <span
                                aria-hidden="true"
                                style={{
                                    marginLeft: "auto",
                                    fontSize: "0.75rem",
                                }}
                            >
                                ↗
                            </span>
                        ) : null}
                    </Tree.Item>
                );
            }

            const collapsible = entry.folder.collapsible !== false;
            const icon =
                entry.folder.icon && ctx.iconResolver
                    ? ctx.iconResolver(entry.folder.icon)
                    : null;
            const indexNode = entry.folder.index;
            const indexActive =
                indexNode !== undefined &&
                !indexNode.external &&
                isActiveUrl(pathname, indexNode.url);
            const branchLinkProps = indexNode
                ? ({
                      href: indexNode.url,
                      external: indexNode.external,
                      ...(indexNode.external ? {} : { prefetch: ctx.prefetch }),
                  } as Record<string, unknown>)
                : undefined;

            return (
                <Tree.Branch
                    key={entry.key}
                    node={entry.treeNode}
                    indexPath={entry.indexPath}
                >
                    {indexNode ? (
                        <Tree.BranchControl
                            as={Link}
                            className={slots.node}
                            aria-current={indexActive ? "page" : undefined}
                            onClick={() => {
                                restoreBranchScroll();
                                ctx.setSidebarOpen(false);
                            }}
                            {...branchLinkProps}
                        >
                            {icon ? <Tree.Leading>{icon}</Tree.Leading> : null}
                            <Tree.Text>{entry.folder.name}</Tree.Text>
                            {collapsible ? (
                                <Tree.Indicator
                                    style={{
                                        cursor: "pointer",
                                        padding: "4px",
                                        margin: "-4px",
                                    }}
                                    onClick={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        toggleFolder(entry.treeNode.value);
                                    }}
                                />
                            ) : null}
                        </Tree.BranchControl>
                    ) : (
                        <Tree.BranchControl
                            className={slots.node}
                            onClick={() => {
                                restoreBranchScroll();
                                if (collapsible) {
                                    toggleFolder(entry.treeNode.value);
                                }
                            }}
                        >
                            {icon ? <Tree.Leading>{icon}</Tree.Leading> : null}
                            <Tree.Text>{entry.folder.name}</Tree.Text>
                            {collapsible ? <Tree.Indicator /> : null}
                        </Tree.BranchControl>
                    )}
                    {entry.children.length > 0 ? (
                        <Tree.Group>{renderEntries(entry.children)}</Tree.Group>
                    ) : null}
                </Tree.Branch>
            );
        });

    return (
        <Tree.Root
            ref={treeRef}
            className={slots.root}
            items={built.treeItems}
            expandOnClick={false}
            expandedValue={effectiveExpanded}
            onExpandedValueChange={(details) =>
                setExpandedValue(details.expandedValue)
            }
            selectedValue={selectedValue}
        >
            <Tree.Tree aria-label="Documentation pages">
                {renderEntries(built.entries)}
            </Tree.Tree>
        </Tree.Root>
    );
}
