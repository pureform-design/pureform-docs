import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
} from "@pureform-docs/core";
import { Tree } from "@pureform/solid-web/tree";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, For, Show } from "solid-js";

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

export interface PageTreeProps {
    readonly nodes: readonly PageTreeNode[];
    readonly level?: number | undefined;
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
          readonly name: string | undefined;
      }
    | {
          readonly kind: "page";
          readonly page: PageTreeItem;
          readonly treeNode: DocsTreeNode;
          readonly indexPath: number[];
      }
    | {
          readonly kind: "folder";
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

    for (const node of nodes) {
        if (node.type === "separator") {
            entries.push({
                kind: "separator",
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

function PageTreeEntries(props: {
    readonly entries: readonly BuiltEntry[];
    readonly nodeClass: string;
    readonly separatorClass: string;
    readonly onToggleFolder: (value: string) => void;
}): JSX.Element {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;

    return (
        <For each={props.entries}>
            {(entry) => {
                if (entry.kind === "separator") {
                    return (
                        <div role="separator" class={props.separatorClass}>
                            {entry.name}
                        </div>
                    );
                }

                if (entry.kind === "page") {
                    const active = () =>
                        !entry.page.external &&
                        isActiveUrl(pathname(), entry.page.url);
                    const linkProps = {
                        href: entry.page.url,
                        external: entry.page.external,
                    } as Record<string, unknown>;

                    return (
                        <Tree.Item
                            as={Link}
                            class={props.nodeClass}
                            node={entry.treeNode}
                            indexPath={entry.indexPath}
                            aria-current={active() ? "page" : undefined}
                            onClick={() => ctx.setSidebarOpen(false)}
                            {...linkProps}
                        >
                            <Show
                                when={
                                    entry.page.icon
                                        ? ctx.iconResolver()
                                        : undefined
                                }
                            >
                                {(resolver) => (
                                    <Tree.Leading>
                                        {resolver()(entry.page.icon!)}
                                    </Tree.Leading>
                                )}
                            </Show>
                            <Tree.Text>{entry.page.name}</Tree.Text>
                            <Show when={entry.page.external}>
                                <span
                                    aria-hidden="true"
                                    style={{
                                        "margin-left": "auto",
                                        "font-size": "0.75em",
                                    }}
                                >
                                    ↗
                                </span>
                            </Show>
                        </Tree.Item>
                    );
                }

                const collapsible = entry.folder.collapsible !== false;
                const indexNode = entry.folder.index;
                const indexActive = () =>
                    indexNode !== undefined &&
                    !indexNode.external &&
                    isActiveUrl(pathname(), indexNode.url);
                const branchLinkProps = indexNode
                    ? ({
                          href: indexNode.url,
                          external: indexNode.external,
                      } as Record<string, unknown>)
                    : undefined;

                return (
                    <Tree.Branch
                        node={entry.treeNode}
                        indexPath={entry.indexPath}
                    >
                        <Show
                            when={indexNode}
                            fallback={
                                <Tree.BranchControl
                                    class={props.nodeClass}
                                    onClick={() => {
                                        if (collapsible) {
                                            props.onToggleFolder(
                                                entry.treeNode.value,
                                            );
                                        }
                                    }}
                                >
                                    <Show
                                        when={
                                            entry.folder.icon
                                                ? ctx.iconResolver()
                                                : undefined
                                        }
                                    >
                                        {(resolver) => (
                                            <Tree.Leading>
                                                {resolver()(entry.folder.icon!)}
                                            </Tree.Leading>
                                        )}
                                    </Show>
                                    <Tree.Text>{entry.folder.name}</Tree.Text>
                                    <Show when={collapsible}>
                                        <Tree.Indicator />
                                    </Show>
                                </Tree.BranchControl>
                            }
                        >
                            <Tree.BranchControl
                                as={Link}
                                class={props.nodeClass}
                                aria-current={
                                    indexActive() ? "page" : undefined
                                }
                                onClick={() => ctx.setSidebarOpen(false)}
                                {...branchLinkProps}
                            >
                                <Show
                                    when={
                                        entry.folder.icon
                                            ? ctx.iconResolver()
                                            : undefined
                                    }
                                >
                                    {(resolver) => (
                                        <Tree.Leading>
                                            {resolver()(entry.folder.icon!)}
                                        </Tree.Leading>
                                    )}
                                </Show>
                                <Tree.Text>{entry.folder.name}</Tree.Text>
                                <Show when={collapsible}>
                                    <Tree.Indicator
                                        style={{
                                            cursor: "pointer",
                                            padding: "4px",
                                            margin: "-4px",
                                        }}
                                        onClick={(event: MouseEvent) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            props.onToggleFolder(
                                                entry.treeNode.value,
                                            );
                                        }}
                                    />
                                </Show>
                            </Tree.BranchControl>
                        </Show>
                        <Show when={entry.children.length > 0}>
                            <Tree.Group>
                                <PageTreeEntries
                                    entries={entry.children}
                                    nodeClass={props.nodeClass}
                                    separatorClass={props.separatorClass}
                                    onToggleFolder={props.onToggleFolder}
                                />
                            </Tree.Group>
                        </Show>
                    </Tree.Branch>
                );
            }}
        </For>
    );
}

export function PageTree(props: PageTreeProps): JSX.Element {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname();
    const slots = useDocsSlots("docsPageTree", PAGE_TREE_SLOTS);

    const built = createMemo(() => buildPageTreeData(props.nodes));
    const [expandedValue, setExpandedValue] = createSignal<
        string[] | undefined
    >(undefined);

    const effectiveExpanded = createMemo(() => {
        const base = expandedValue() ?? [...built().defaultExpanded];
        const locked = built().lockedExpanded;
        if (locked.length === 0) return base;
        const merged = new Set(base);
        for (const value of locked) {
            merged.add(value);
        }
        return [...merged];
    });

    const toggleFolder = (value: string) => {
        const current = effectiveExpanded();
        if (current.includes(value)) {
            setExpandedValue(current.filter((item) => item !== value));
        } else {
            setExpandedValue([...current, value]);
        }
    };

    const selectedValue = createMemo(() => {
        const current = pathname();
        return built()
            .urlNodes.filter(
                (entry) => !entry.external && isActiveUrl(current, entry.url),
            )
            .map((entry) => entry.value);
    });

    return (
        <Tree.Root
            class={slots().root}
            items={built().treeItems}
            expandOnClick={false}
            expandedValue={effectiveExpanded()}
            onExpandedValueChange={(details) =>
                setExpandedValue(details.expandedValue)
            }
            selectedValue={selectedValue()}
        >
            <Tree.Tree aria-label="Documentation pages">
                <PageTreeEntries
                    entries={built().entries}
                    nodeClass={slots().node}
                    separatorClass={slots().separator}
                    onToggleFolder={toggleFolder}
                />
            </Tree.Tree>
        </Tree.Root>
    );
}
