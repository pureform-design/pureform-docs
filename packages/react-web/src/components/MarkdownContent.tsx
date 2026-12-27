"use client";

import {
    parseMarkdown,
    type MarkdownBlock,
    type MarkdownInline,
} from "@pureform-docs/core";
import {
    mdxComponents,
    useMDXComponents,
    type MDXComponents,
} from "@pureform-mdx/react-web";
import { Fragment, useMemo, type ElementType, type ReactNode } from "react";

export interface MarkdownContentProps {
    readonly content: string;
}

function resolveTag(components: MDXComponents, tag: string): ElementType {
    return (components[tag] ?? tag) as ElementType;
}

function renderInline(
    nodes: readonly MarkdownInline[],
    components: MDXComponents,
): ReactNode {
    return nodes.map((node, index) => {
        switch (node.type) {
            case "text":
                return <Fragment key={index}>{node.value}</Fragment>;
            case "break":
                return <br key={index} />;
            case "code": {
                const Code = resolveTag(components, "code");
                return <Code key={index}>{node.value}</Code>;
            }
            case "strong": {
                const Strong = resolveTag(components, "strong");
                return (
                    <Strong key={index}>
                        {renderInline(node.children, components)}
                    </Strong>
                );
            }
            case "em": {
                const Em = resolveTag(components, "em");
                return (
                    <Em key={index}>
                        {renderInline(node.children, components)}
                    </Em>
                );
            }
            case "del": {
                const Del = resolveTag(components, "del");
                return (
                    <Del key={index}>
                        {renderInline(node.children, components)}
                    </Del>
                );
            }
            case "link": {
                const Anchor = resolveTag(components, "a");
                return (
                    <Anchor key={index} href={node.href}>
                        {renderInline(node.children, components)}
                    </Anchor>
                );
            }
        }
    });
}

function renderBlocks(
    blocks: readonly MarkdownBlock[],
    components: MDXComponents,
): ReactNode {
    return blocks.map((block, index) => {
        switch (block.type) {
            case "heading": {
                const Heading = resolveTag(components, `h${block.depth}`);
                return (
                    <Heading key={index}>
                        {renderInline(block.children, components)}
                    </Heading>
                );
            }
            case "paragraph": {
                const Paragraph = resolveTag(components, "p");
                return (
                    <Paragraph key={index}>
                        {renderInline(block.children, components)}
                    </Paragraph>
                );
            }
            case "code": {
                const Pre = resolveTag(components, "pre");
                const Code = resolveTag(components, "code");
                return (
                    <Pre key={index}>
                        <Code
                            className={
                                block.language
                                    ? `language-${block.language}`
                                    : undefined
                            }
                        >
                            {block.value}
                        </Code>
                    </Pre>
                );
            }
            case "blockquote": {
                const Blockquote = resolveTag(components, "blockquote");
                return (
                    <Blockquote key={index}>
                        {renderBlocks(block.children, components)}
                    </Blockquote>
                );
            }
            case "list": {
                const List = resolveTag(
                    components,
                    block.ordered ? "ol" : "ul",
                );
                const ListItem = resolveTag(components, "li");
                return (
                    <List key={index}>
                        {block.items.map((itemBlocks, itemIndex) => {
                            const singlePara =
                                itemBlocks.length === 1 &&
                                itemBlocks[0]?.type === "paragraph"
                                    ? itemBlocks[0]
                                    : undefined;
                            return (
                                <ListItem key={itemIndex}>
                                    {singlePara
                                        ? renderInline(
                                              singlePara.children,
                                              components,
                                          )
                                        : renderBlocks(itemBlocks, components)}
                                </ListItem>
                            );
                        })}
                    </List>
                );
            }
            case "table": {
                const Table = resolveTag(components, "table");
                const Thead = resolveTag(components, "thead");
                const Tbody = resolveTag(components, "tbody");
                const Tr = resolveTag(components, "tr");
                const Th = resolveTag(components, "th");
                const Td = resolveTag(components, "td");
                return (
                    <Table key={index}>
                        <Thead>
                            <Tr>
                                {block.headers.map((cell, cellIndex) => (
                                    <Th key={cellIndex}>
                                        {renderInline(cell, components)}
                                    </Th>
                                ))}
                            </Tr>
                        </Thead>
                        <Tbody>
                            {block.rows.map((row, rowIndex) => (
                                <Tr key={rowIndex}>
                                    {row.map((cell, cellIndex) => (
                                        <Td key={cellIndex}>
                                            {renderInline(cell, components)}
                                        </Td>
                                    ))}
                                </Tr>
                            ))}
                        </Tbody>
                    </Table>
                );
            }
            case "hr": {
                const Hr = resolveTag(components, "hr");
                return <Hr key={index} />;
            }
        }
    });
}

/**
 * Parses Markdown and renders it using the active `MDXProvider` component map
 * (falling back to `@pureform-mdx/react`'s built-in Pureform MDX components).
 */
export function MarkdownContent(props: MarkdownContentProps): ReactNode {
    const contextComponents = useMDXComponents();
    const components = useMemo<MDXComponents>(
        () => ({
            ...mdxComponents,
            ...contextComponents,
        }),
        [contextComponents],
    );
    const blocks = useMemo(() => parseMarkdown(props.content), [props.content]);

    return <>{renderBlocks(blocks, components)}</>;
}
