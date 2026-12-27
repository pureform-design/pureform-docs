import {
    parseMarkdown,
    type MarkdownBlock,
    type MarkdownInline,
} from "@pureform-docs/core";
import {
    mdxComponents,
    useMDXComponents,
    type MDXComponents,
} from "@pureform-mdx/solid-web";
import { Dynamic, type JSX } from "@solidjs/web";
import { createMemo, For, type ValidComponent } from "solid-js";

export interface MarkdownContentProps {
    readonly content: string;
}

function resolveTag(components: MDXComponents, tag: string): ValidComponent {
    return (components[tag] ?? tag) as ValidComponent;
}

function InlineNodes(props: {
    readonly nodes: readonly MarkdownInline[];
    readonly components: MDXComponents;
}): JSX.Element {
    return (
        <For each={props.nodes}>
            {(node) => {
                switch (node.type) {
                    case "text":
                        return node.value;
                    case "break":
                        return <br />;
                    case "code":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "code")}
                            >
                                {node.value}
                            </Dynamic>
                        );
                    case "strong":
                        return (
                            <Dynamic
                                component={resolveTag(
                                    props.components,
                                    "strong",
                                )}
                            >
                                <InlineNodes
                                    nodes={node.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                    case "em":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "em")}
                            >
                                <InlineNodes
                                    nodes={node.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                    case "del":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "del")}
                            >
                                <InlineNodes
                                    nodes={node.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                    case "link":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "a")}
                                href={node.href}
                            >
                                <InlineNodes
                                    nodes={node.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                }
            }}
        </For>
    );
}

function BlockNodes(props: {
    readonly blocks: readonly MarkdownBlock[];
    readonly components: MDXComponents;
}): JSX.Element {
    return (
        <For each={props.blocks}>
            {(block) => {
                switch (block.type) {
                    case "heading": {
                        const tag = `h${block.depth}`;
                        return (
                            <Dynamic
                                component={resolveTag(props.components, tag)}
                            >
                                <InlineNodes
                                    nodes={block.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                    }
                    case "paragraph":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "p")}
                            >
                                <InlineNodes
                                    nodes={block.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                    case "code":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "pre")}
                            >
                                <Dynamic
                                    component={resolveTag(
                                        props.components,
                                        "code",
                                    )}
                                    class={
                                        block.language
                                            ? `language-${block.language}`
                                            : undefined
                                    }
                                >
                                    {block.value}
                                </Dynamic>
                            </Dynamic>
                        );
                    case "blockquote":
                        return (
                            <Dynamic
                                component={resolveTag(
                                    props.components,
                                    "blockquote",
                                )}
                            >
                                <BlockNodes
                                    blocks={block.children}
                                    components={props.components}
                                />
                            </Dynamic>
                        );
                    case "list": {
                        const listTag = block.ordered ? "ol" : "ul";
                        return (
                            <Dynamic
                                component={resolveTag(
                                    props.components,
                                    listTag,
                                )}
                            >
                                <For each={block.items}>
                                    {(itemBlocks) => {
                                        const singlePara =
                                            itemBlocks.length === 1 &&
                                            itemBlocks[0]?.type === "paragraph"
                                                ? itemBlocks[0]
                                                : undefined;
                                        return (
                                            <Dynamic
                                                component={resolveTag(
                                                    props.components,
                                                    "li",
                                                )}
                                            >
                                                {singlePara ? (
                                                    <InlineNodes
                                                        nodes={
                                                            singlePara.children
                                                        }
                                                        components={
                                                            props.components
                                                        }
                                                    />
                                                ) : (
                                                    <BlockNodes
                                                        blocks={itemBlocks}
                                                        components={
                                                            props.components
                                                        }
                                                    />
                                                )}
                                            </Dynamic>
                                        );
                                    }}
                                </For>
                            </Dynamic>
                        );
                    }
                    case "table":
                        return (
                            <Dynamic
                                component={resolveTag(
                                    props.components,
                                    "table",
                                )}
                            >
                                <Dynamic
                                    component={resolveTag(
                                        props.components,
                                        "thead",
                                    )}
                                >
                                    <Dynamic
                                        component={resolveTag(
                                            props.components,
                                            "tr",
                                        )}
                                    >
                                        <For each={block.headers}>
                                            {(cell) => (
                                                <Dynamic
                                                    component={resolveTag(
                                                        props.components,
                                                        "th",
                                                    )}
                                                >
                                                    <InlineNodes
                                                        nodes={cell}
                                                        components={
                                                            props.components
                                                        }
                                                    />
                                                </Dynamic>
                                            )}
                                        </For>
                                    </Dynamic>
                                </Dynamic>
                                <Dynamic
                                    component={resolveTag(
                                        props.components,
                                        "tbody",
                                    )}
                                >
                                    <For each={block.rows}>
                                        {(row) => (
                                            <Dynamic
                                                component={resolveTag(
                                                    props.components,
                                                    "tr",
                                                )}
                                            >
                                                <For each={row}>
                                                    {(cell) => (
                                                        <Dynamic
                                                            component={resolveTag(
                                                                props.components,
                                                                "td",
                                                            )}
                                                        >
                                                            <InlineNodes
                                                                nodes={cell}
                                                                components={
                                                                    props.components
                                                                }
                                                            />
                                                        </Dynamic>
                                                    )}
                                                </For>
                                            </Dynamic>
                                        )}
                                    </For>
                                </Dynamic>
                            </Dynamic>
                        );
                    case "hr":
                        return (
                            <Dynamic
                                component={resolveTag(props.components, "hr")}
                            />
                        );
                }
            }}
        </For>
    );
}

/**
 * Parses Markdown and renders it using the active `MDXProvider` component map
 * (falling back to `@pureform-mdx/solid`'s built-in Pureform MDX components).
 */
export function MarkdownContent(props: MarkdownContentProps): JSX.Element {
    const contextComponents = useMDXComponents();
    const components: MDXComponents = {
        ...mdxComponents,
        ...contextComponents,
    };
    const blocks = createMemo(() => parseMarkdown(props.content));

    return <BlockNodes blocks={blocks()} components={components} />;
}
