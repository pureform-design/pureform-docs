import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
} from "@pureform-docs/core";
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
    const pathname = ctx.adapter.usePathname();
    const Link = ctx.adapter.Link;
    const active = () =>
        !props.item.external && isActiveUrl(pathname(), props.item.url);

    return (
        <li
            style={{
                "padding-left": `${props.level * 0.75}rem`,
            }}
        >
            <Link
                href={props.item.url}
                external={props.item.external}
                aria-current={active() ? "page" : undefined}
                onClick={() => ctx.setSidebarOpen(false)}
                class="pf-docs-tree-link"
            >
                <Show when={props.item.icon ? ctx.iconResolver() : undefined}>
                    {(resolver) => resolver()(props.item.icon!)}
                </Show>
                <span>{props.item.name}</span>
                <Show when={props.item.external}>
                    <span aria-hidden="true" style={{ "font-size": "0.75em" }}>
                        ↗
                    </span>
                </Show>
            </Link>
        </li>
    );
}

function PageTreeFolderView(props: {
    readonly folder: PageTreeFolder;
    readonly level: number;
}): JSX.Element {
    const ctx = useDocsContext();
    const pathname = ctx.adapter.usePathname();
    const [open, setOpen] = createSignal(props.folder.defaultOpen ?? true);
    const collapsible = () => props.folder.collapsible ?? true;
    const Link = ctx.adapter.Link;

    return (
        <li>
            <div
                class="pf-docs-tree-folder-row"
                style={{
                    "padding-left": `${0.625 + props.level * 0.75}rem`,
                }}
            >
                <Show
                    when={props.folder.index}
                    fallback={
                        <button
                            type="button"
                            class="pf-docs-tree-folder-trigger"
                            onClick={() =>
                                collapsible() && setOpen((prev) => !prev)
                            }
                            aria-expanded={open() ? "true" : "false"}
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
                            class="pf-docs-tree-link"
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
                        class="pf-docs-tree-folder-toggle"
                        aria-label={
                            open()
                                ? `Collapse ${props.folder.name}`
                                : `Expand ${props.folder.name}`
                        }
                        aria-expanded={open() ? "true" : "false"}
                        onClick={() => setOpen((prev) => !prev)}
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
    const level = () => props.level ?? 0;

    return (
        <ul class="pf-docs-tree">
            <For each={props.nodes}>
                {(node) => {
                    if (node.type === "separator") {
                        return (
                            <li role="separator" class="pf-docs-tree-separator">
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
