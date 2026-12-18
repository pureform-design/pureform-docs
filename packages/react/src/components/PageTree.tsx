"use client";

import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
    type PageTreeSeparator,
} from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/react";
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
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname()();
    const active = isActiveUrl(pathname, props.item.url);
    const Link = ctx.adapter.Link;

    return (
        <li>
            <Link
                href={props.item.url}
                external={props.item.external}
                aria-current={active ? "page" : undefined}
                onClick={() => ctx.setSidebarOpen(false)}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    padding: "0.375rem 0.625rem",
                    paddingLeft: `${0.625 + props.depth * 0.75}rem`,
                    borderRadius: "0.375rem",
                    fontSize: "0.875rem",
                    fontWeight: active ? 600 : 400,
                    color: active ? tokens.primary : tokens.onSurfaceVariant,
                    background: active
                        ? tokens.surfaceContainerHigh
                        : "transparent",
                    textDecoration: "none",
                }}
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
    const tokens = useMdxTokens();
    return (
        <li
            role="separator"
            style={{
                padding: "0.75rem 0.625rem 0.25rem",
                fontSize: "0.75rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                color: tokens.onSurfaceVariant,
            }}
        >
            {props.separator.name}
        </li>
    );
}

function TreeFolderNode(props: {
    readonly folder: PageTreeFolder;
    readonly depth: number;
}): ReactNode {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname()();
    const collapsible = props.folder.collapsible !== false;
    const [open, setOpen] = useState(props.folder.defaultOpen ?? true);
    const Link = ctx.adapter.Link;
    const indexNode = props.folder.index;

    return (
        <li>
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.375rem 0.625rem",
                    paddingLeft: `${0.625 + props.depth * 0.75}rem`,
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    color: tokens.onSurface,
                }}
            >
                {indexNode ? (
                    <Link
                        href={indexNode.url}
                        aria-current={
                            isActiveUrl(pathname, indexNode.url)
                                ? "page"
                                : undefined
                        }
                        onClick={() => ctx.setSidebarOpen(false)}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            color: isActiveUrl(pathname, indexNode.url)
                                ? tokens.primary
                                : "inherit",
                            textDecoration: "none",
                            flex: 1,
                        }}
                    >
                        {props.folder.icon && ctx.iconResolver
                            ? ctx.iconResolver(props.folder.icon)
                            : null}
                        <span>{props.folder.name}</span>
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={() => collapsible && setOpen((prev) => !prev)}
                        aria-expanded={open}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "inherit",
                            font: "inherit",
                            cursor: collapsible ? "pointer" : "default",
                            flex: 1,
                            textAlign: "left",
                        }}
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
                        aria-label={
                            open
                                ? `Collapse ${props.folder.name}`
                                : `Expand ${props.folder.name}`
                        }
                        aria-expanded={open}
                        onClick={() => setOpen((prev) => !prev)}
                        style={{
                            background: "none",
                            border: "none",
                            color: tokens.onSurfaceVariant,
                            cursor: "pointer",
                            padding: "0 0.25rem",
                            fontSize: "0.75rem",
                        }}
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
        <ul
            style={{
                listStyle: "none",
                margin: 0,
                padding: 0,
                display: "flex",
                flexDirection: "column",
                gap: "0.125rem",
            }}
        >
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
