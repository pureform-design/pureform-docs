import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
} from "@pureform-docs/core";
import { useMdxTokens } from "@pureform-mdx/solid";
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";

import { useDocsContext } from "../context.js";

export interface PageTreeProps {
    readonly nodes: readonly PageTreeNode[];
    readonly level?: number | undefined;
}

function PageTreeItemView(props: {
    readonly item: PageTreeItem;
    readonly level: number;
}): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;
    const active = () =>
        !props.item.external && isActiveUrl(pathname(), props.item.url);

    return (
        <li>
            <Link
                href={props.item.url}
                external={props.item.external}
                aria-current={active() ? "page" : undefined}
                onClick={() => ctx.setSidebarOpen(false)}
                class="pf-docs-tree-link"
            >
                <span
                    style={{
                        display: "flex",
                        "align-items": "center",
                        gap: "0.5rem",
                        padding: "0.375rem 0.625rem",
                        "padding-left": `${0.625 + props.level * 0.75}rem`,
                        "border-radius": "0.375rem",
                        "font-size": "0.875rem",
                        "font-weight": active() ? "600" : "400",
                        color: active()
                            ? tokens().primary
                            : tokens().onSurfaceVariant,
                        "background-color": active()
                            ? tokens().surfaceContainerHigh
                            : "transparent",
                        "text-decoration": "none",
                    }}
                >
                    <Show
                        when={props.item.icon ? ctx.iconResolver() : undefined}
                    >
                        {(resolver) => resolver()(props.item.icon!)}
                    </Show>
                    <span>{props.item.name}</span>
                    <Show when={props.item.external}>
                        <span
                            aria-hidden="true"
                            style={{ "font-size": "0.75em" }}
                        >
                            ↗
                        </span>
                    </Show>
                </span>
            </Link>
        </li>
    );
}

function PageTreeFolderView(props: {
    readonly folder: PageTreeFolder;
    readonly level: number;
}): JSX.Element {
    const ctx = useDocsContext();
    const tokens = useMdxTokens();
    const pathname = ctx.adapter.usePathname();
    const [open, setOpen] = createSignal(props.folder.defaultOpen ?? true);
    const collapsible = () => props.folder.collapsible ?? true;
    const Link = ctx.adapter.Link;

    return (
        <li>
            <div
                style={{
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                    padding: "0.375rem 0.625rem",
                    "padding-left": `${0.625 + props.level * 0.75}rem`,
                    "font-size": "0.875rem",
                    "font-weight": "500",
                    color: tokens().onSurface,
                }}
            >
                <Show
                    when={props.folder.index}
                    fallback={
                        <button
                            type="button"
                            onClick={() =>
                                collapsible() && setOpen((prev) => !prev)
                            }
                            aria-expanded={open() ? "true" : "false"}
                            style={{
                                display: "flex",
                                "align-items": "center",
                                gap: "0.5rem",
                                background: "none",
                                border: "none",
                                padding: 0,
                                color: "inherit",
                                font: "inherit",
                                cursor: collapsible() ? "pointer" : "default",
                                flex: 1,
                                "text-align": "left",
                            }}
                        >
                            <Show
                                when={
                                    props.folder.icon
                                        ? ctx.iconResolver()
                                        : undefined
                                }
                            >
                                {(resolver) => resolver()(props.folder.icon!)}
                            </Show>
                            <span>{props.folder.name}</span>
                        </button>
                    }
                >
                    {(indexItem) => (
                        <Link
                            href={indexItem().url}
                            aria-current={
                                isActiveUrl(pathname(), indexItem().url)
                                    ? "page"
                                    : undefined
                            }
                            onClick={() => ctx.setSidebarOpen(false)}
                        >
                            <span>{props.folder.name}</span>
                        </Link>
                    )}
                </Show>

                <Show when={collapsible()}>
                    <button
                        type="button"
                        aria-label={
                            open()
                                ? `Collapse ${props.folder.name}`
                                : `Expand ${props.folder.name}`
                        }
                        aria-expanded={open() ? "true" : "false"}
                        onClick={() => setOpen((prev) => !prev)}
                        style={{
                            background: "none",
                            border: "none",
                            color: tokens().onSurfaceVariant,
                            cursor: "pointer",
                            padding: "0 0.25rem",
                        }}
                    >
                        {open() ? "▾" : "▸"}
                    </button>
                </Show>
            </div>

            <Show when={open() && props.folder.children.length > 0}>
                <PageTree
                    nodes={props.folder.children}
                    level={props.level + 1}
                />
            </Show>
        </li>
    );
}

export function PageTree(props: PageTreeProps): JSX.Element {
    const tokens = useMdxTokens();
    const level = () => props.level ?? 0;

    return (
        <ul
            style={{
                "list-style": "none",
                margin: 0,
                padding: 0,
                display: "flex",
                "flex-direction": "column",
                gap: "0.125rem",
            }}
        >
            <For each={props.nodes}>
                {(node) => {
                    if (node.type === "separator") {
                        return (
                            <li
                                role="separator"
                                style={{
                                    padding: "0.75rem 0.625rem 0.25rem",
                                    "font-size": "0.75rem",
                                    "font-weight": "600",
                                    "text-transform": "uppercase",
                                    "letter-spacing": "0.05em",
                                    color: tokens().onSurfaceVariant,
                                }}
                            >
                                {node.name}
                            </li>
                        );
                    }
                    if (node.type === "folder") {
                        return (
                            <PageTreeFolderView folder={node} level={level()} />
                        );
                    }
                    return <PageTreeItemView item={node} level={level()} />;
                }}
            </For>
        </ul>
    );
}
