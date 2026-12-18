"use client";

import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
    type PageTreeSeparator,
} from "@pureform-docs/core";
import { useState, type ReactNode } from "react";

import { useDocsContext } from "../context.js";

export interface PageTreeViewProps {
    readonly nodes: readonly PageTreeNode[];
    readonly depth?: number;
}

function TreeItemNode(props: {
    readonly item: PageTreeItem;
    readonly depth: number;
}): ReactNode {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname()();
    const active = isActiveUrl(pathname, props.item.url);
    const Link = ctx.adapter.Link;

    return (
        <li
            style={{
                paddingLeft: `${props.depth * 0.75}rem`,
            }}
        >
            <Link
                href={props.item.url}
                external={props.item.external}
                aria-current={active ? "page" : undefined}
                onClick={() => ctx.setSidebarOpen(false)}
                className="pf-docs-tree-link"
            >
                {props.item.icon && ctx.iconResolver
                    ? ctx.iconResolver(props.item.icon)
                    : null}
                <span>{props.item.name}</span>
                {props.item.external ? (
                    <span
                        aria-hidden="true"
                        style={{ marginLeft: "auto", fontSize: "0.75rem" }}
                    >
                        ↗
                    </span>
                ) : null}
            </Link>
        </li>
    );
}

function TreeSeparatorNode(props: {
    readonly separator: PageTreeSeparator;
}): ReactNode {
    return (
        <li role="separator" className="pf-docs-tree-separator">
            {props.separator.name}
        </li>
    );
}

function TreeFolderNode(props: {
    readonly folder: PageTreeFolder;
    readonly depth: number;
}): ReactNode {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname()();
    const collapsible = props.folder.collapsible !== false;
    const [open, setOpen] = useState(props.folder.defaultOpen ?? true);
    const Link = ctx.adapter.Link;
    const indexNode = props.folder.index;

    return (
        <li>
            <div
                className="pf-docs-tree-folder-row"
                style={{
                    paddingLeft: `${0.625 + props.depth * 0.75}rem`,
                }}
            >
                {indexNode ? (
                    <Link
                        href={indexNode.url}
                        className="pf-docs-tree-link"
                        aria-current={
                            isActiveUrl(pathname, indexNode.url)
                                ? "page"
                                : undefined
                        }
                        onClick={() => ctx.setSidebarOpen(false)}
                    >
                        {props.folder.icon && ctx.iconResolver
                            ? ctx.iconResolver(props.folder.icon)
                            : null}
                        <span>{props.folder.name}</span>
                    </Link>
                ) : (
                    <button
                        type="button"
                        className="pf-docs-tree-folder-trigger"
                        onClick={() => collapsible && setOpen((prev) => !prev)}
                        aria-expanded={open}
                    >
                        {props.folder.icon && ctx.iconResolver
                            ? ctx.iconResolver(props.folder.icon)
                            : null}
                        <span>{props.folder.name}</span>
                    </button>
                )}
                {collapsible ? (
                    <button
                        type="button"
                        className="pf-docs-tree-folder-toggle"
                        aria-label={
                            open
                                ? `Collapse ${props.folder.name}`
                                : `Expand ${props.folder.name}`
                        }
                        aria-expanded={open}
                        onClick={() => setOpen((prev) => !prev)}
                    >
                        {open ? "▾" : "▸"}
                    </button>
                ) : null}
            </div>
            {open && props.folder.children.length > 0 ? (
                <PageTreeView
                    nodes={props.folder.children}
                    depth={props.depth + 1}
                />
            ) : null}
        </li>
    );
}

/**
 * Recursive renderer for a `PageTree` node list.
 */
export function PageTreeView(props: PageTreeViewProps): ReactNode {
    const depth = props.depth ?? 0;

    return (
        <ul className="pf-docs-tree">
            {props.nodes.map((node, index) => {
                if (node.type === "page") {
                    return (
                        <TreeItemNode
                            key={node.url}
                            item={node}
                            depth={depth}
                        />
                    );
                }
                if (node.type === "separator") {
                    return (
                        <TreeSeparatorNode
                            key={`sep-${index}-${node.name}`}
                            separator={node}
                        />
                    );
                }
                return (
                    <TreeFolderNode
                        key={`folder-${index}-${node.name}`}
                        folder={node}
                        depth={depth}
                    />
                );
            })}
        </ul>
    );
}
