import {
    isActiveUrl,
    type PageTreeFolder,
    type PageTreeItem,
    type PageTreeNode,
} from "@pureform-docs/core";
import { Tree } from "@pureform/solid-web/tree";
import type { JSX } from "@solidjs/web";
import {
    createEffect,
    createMemo,
    createSignal,
    For,
    Show,
    untrack,
} from "solid-js";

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
                ancestors: ancestorValues,
            });
            entries.push({
                kind: "page",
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
    readonly onRestoreBranchScroll: () => void;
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
                        ...(entry.page.external
                            ? {}
                            : { prefetch: ctx.prefetch() }),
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
                          ...(indexNode.external
                              ? {}
                              : { prefetch: ctx.prefetch() }),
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
                                        props.onRestoreBranchScroll();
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
                                onClick={() => {
                                    props.onRestoreBranchScroll();
                                    ctx.setSidebarOpen(false);
                                }}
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
                                    onRestoreBranchScroll={
                                        props.onRestoreBranchScroll
                                    }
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
    const [rootEl, setRootEl] = createSignal<HTMLElement | undefined>(
        undefined,
    );
    let pendingScroll = false;
    let pendingBranchScroll: SavedScrollPosition | null = null;
    let pendingBranchScrollTimer: ReturnType<typeof setTimeout> | undefined;

    const clearPendingBranchScroll = () => {
        pendingBranchScroll = null;
        if (pendingBranchScrollTimer !== undefined) {
            clearTimeout(pendingBranchScrollTimer);
            pendingBranchScrollTimer = undefined;
        }
    };

    const restoreBranchScroll = () => {
        const saved = pendingBranchScroll;
        if (!saved) return;
        clearPendingBranchScroll();
        restoreScrollPosition(saved);
    };

    // Pureform's tree-view focuses the outer branch treeitem without
    // preventScroll on branch-control clicks, which scrolls expanded branches
    // whose children extend past the sidebar viewport. Capture and restore the
    // scroll position around the branch-control click.
    // Cleanup uses a macrotask (not queueMicrotask) because real browser clicks
    // flush microtasks after each listener returns, which would clear the saved
    // position between capture and Solid's delegated document click handler.
    createEffect(
        () => rootEl(),
        (root) => {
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
                pendingBranchScroll = saved;
                pendingBranchScrollTimer = setTimeout(() => {
                    if (pendingBranchScroll === saved) {
                        pendingBranchScroll = null;
                        pendingBranchScrollTimer = undefined;
                    }
                }, 0);
            };
            root.addEventListener("click", onClickCapture, true);
            return () => {
                clearPendingBranchScroll();
                root.removeEventListener("click", onClickCapture, true);
            };
        },
    );

    const activeAncestors = createMemo(() => {
        const current = pathname();
        const ancestors = new Set<string>();
        for (const entry of built().urlNodes) {
            if (!entry.external && isActiveUrl(current, entry.url)) {
                for (const ancestor of entry.ancestors) {
                    ancestors.add(ancestor);
                }
            }
        }
        return [...ancestors];
    });

    const [expandedValue, setExpandedValue] = createSignal<
        string[] | undefined
    >(undefined);

    const effectiveExpanded = createMemo(() => {
        const base = expandedValue() ?? [
            ...new Set([
                ...built().defaultExpanded,
                ...untrack(activeAncestors),
            ]),
        ];
        const locked = built().lockedExpanded;
        if (locked.length === 0) return base;
        const merged = new Set(base);
        for (const value of locked) {
            merged.add(value);
        }
        return [...merged];
    });

    createEffect(
        () => ({ path: pathname(), ancestors: activeAncestors() }),
        ({ ancestors }) => {
            pendingScroll = true;
            if (ancestors.length === 0) return;
            const current = effectiveExpanded();
            const missing = ancestors.filter((id) => !current.includes(id));
            if (missing.length > 0) {
                setExpandedValue([...current, ...missing]);
            }
        },
    );

    createEffect(
        () => ({
            path: pathname(),
            ancestors: activeAncestors(),
            expanded: effectiveExpanded(),
        }),
        ({ ancestors, expanded }) => {
            if (!pendingScroll) return;
            const expandedSet = new Set(expanded);
            if (ancestors.some((id) => !expandedSet.has(id))) {
                return;
            }
            pendingScroll = false;
            scrollActiveItemIntoView(rootEl() ?? null);
        },
    );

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
            ref={(el) => {
                setRootEl(el);
            }}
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
                    onRestoreBranchScroll={restoreBranchScroll}
                />
            </Tree.Tree>
        </Tree.Root>
    );
}
