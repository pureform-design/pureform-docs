"use client";

import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
} from "@pureform-docs/core";
import { Tree } from "@pureform/react-web/tree";
import { useMemo, useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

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
    }[];
}

function buildPageTreeData(
    nodes: readonly PageTreeNode[],
    parentPath: readonly number[] = [],
): BuiltTree {
    const treeItems: DocsTreeNode[] = [];
    const entries: BuiltEntry[] = [];
    const defaultExpanded: string[] = [];
    const lockedExpanded: string[] = [];
    const urlNodes: {
        readonly value: string;
        readonly url: string;
        readonly external?: boolean | undefined;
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

        const childData = buildPageTreeData(node.children, indexPath);
        const value =
            node.index?.url ?? `folder:${indexPath.join(".")}:${node.name}`;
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
    const [expandedValue, setExpandedValue] = useState<string[]>(() => [
        ...built.defaultExpanded,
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
                            onClick={() => ctx.setSidebarOpen(false)}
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
