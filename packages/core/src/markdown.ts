import { Lexer, Marked, type Token, type Tokens } from "marked";

export type MarkdownInline =
    | { readonly type: "text"; readonly value: string }
    | { readonly type: "code"; readonly value: string }
    | {
          readonly type: "strong";
          readonly children: readonly MarkdownInline[];
      }
    | {
          readonly type: "em";
          readonly children: readonly MarkdownInline[];
      }
    | {
          readonly type: "del";
          readonly children: readonly MarkdownInline[];
      }
    | {
          readonly type: "link";
          readonly href: string;
          readonly children: readonly MarkdownInline[];
      }
    | { readonly type: "break" };

export type MarkdownBlock =
    | {
          readonly type: "heading";
          readonly depth: 1 | 2 | 3 | 4 | 5 | 6;
          readonly children: readonly MarkdownInline[];
      }
    | {
          readonly type: "paragraph";
          readonly children: readonly MarkdownInline[];
      }
    | {
          readonly type: "code";
          readonly language?: string | undefined;
          readonly value: string;
      }
    | {
          readonly type: "blockquote";
          readonly children: readonly MarkdownBlock[];
      }
    | {
          readonly type: "list";
          readonly ordered: boolean;
          readonly items: readonly (readonly MarkdownBlock[])[];
      }
    | {
          readonly type: "table";
          readonly headers: readonly (readonly MarkdownInline[])[];
          readonly rows: readonly (readonly (readonly MarkdownInline[])[])[];
      }
    | { readonly type: "hr" };

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/**
 * Allows relative paths, hash anchors, and safe `http:` / `https:` / `mailto:` URLs.
 * Returns `undefined` for potentially dangerous protocols such as `javascript:` or `data:`.
 */
export function sanitizeMarkdownHref(rawHref: string): string | undefined {
    const trimmed = rawHref.trim();
    if (trimmed.length === 0) return undefined;
    if (
        trimmed.startsWith("/") ||
        trimmed.startsWith("#") ||
        trimmed.startsWith("./") ||
        trimmed.startsWith("../")
    ) {
        return trimmed;
    }
    const colonIndex = trimmed.indexOf(":");
    if (colonIndex === -1) {
        return trimmed;
    }
    const protocol = trimmed.slice(0, colonIndex + 1).toLowerCase();
    return SAFE_URL_PROTOCOLS.has(protocol) ? trimmed : undefined;
}

const MARKED_OPTIONS = { gfm: true, breaks: false } as const;
const markedInstance = new Marked(MARKED_OPTIONS);

function pushText(nodes: MarkdownInline[], value: string): void {
    if (value.length === 0) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === "text") {
        nodes[nodes.length - 1] = { type: "text", value: prev.value + value };
    } else {
        nodes.push({ type: "text", value });
    }
}

function convertInlineTokens(
    tokens: readonly Token[] | undefined,
): readonly MarkdownInline[] {
    if (!tokens || tokens.length === 0) return [];
    const nodes: MarkdownInline[] = [];

    for (const token of tokens) {
        switch (token.type) {
            case "text": {
                const t = token as Tokens.Text;
                if (t.tokens && t.tokens.length > 0) {
                    for (const child of convertInlineTokens(t.tokens)) {
                        if (child.type === "text") {
                            pushText(nodes, child.value);
                        } else {
                            nodes.push(child);
                        }
                    }
                } else {
                    pushText(nodes, t.text);
                }
                break;
            }
            case "escape": {
                const t = token as Tokens.Escape;
                pushText(nodes, t.text);
                break;
            }
            case "codespan": {
                const t = token as Tokens.Codespan;
                nodes.push({ type: "code", value: t.text });
                break;
            }
            case "strong": {
                const t = token as Tokens.Strong;
                nodes.push({
                    type: "strong",
                    children: convertInlineTokens(t.tokens),
                });
                break;
            }
            case "em": {
                const t = token as Tokens.Em;
                nodes.push({
                    type: "em",
                    children: convertInlineTokens(t.tokens),
                });
                break;
            }
            case "del": {
                const t = token as Tokens.Del;
                nodes.push({
                    type: "del",
                    children: convertInlineTokens(t.tokens),
                });
                break;
            }
            case "link": {
                const t = token as Tokens.Link;
                const safeHref = sanitizeMarkdownHref(t.href);
                if (safeHref) {
                    nodes.push({
                        type: "link",
                        href: safeHref,
                        children: convertInlineTokens(t.tokens),
                    });
                } else {
                    pushText(nodes, t.raw);
                }
                break;
            }
            case "br": {
                nodes.push({ type: "break" });
                break;
            }
            case "image": {
                const t = token as Tokens.Image;
                pushText(nodes, t.text || t.raw);
                break;
            }
            default: {
                if ("raw" in token && typeof token.raw === "string") {
                    pushText(nodes, token.raw);
                }
                break;
            }
        }
    }

    return nodes;
}

function convertBlockTokens(
    tokens: readonly Token[] | undefined,
): readonly MarkdownBlock[] {
    if (!tokens || tokens.length === 0) return [];
    const blocks: MarkdownBlock[] = [];

    for (const token of tokens) {
        switch (token.type) {
            case "space":
            case "def":
                break;
            case "heading": {
                const t = token as Tokens.Heading;
                const depth = Math.min(6, Math.max(1, t.depth)) as
                    | 1
                    | 2
                    | 3
                    | 4
                    | 5
                    | 6;
                blocks.push({
                    type: "heading",
                    depth,
                    children: convertInlineTokens(t.tokens),
                });
                break;
            }
            case "paragraph": {
                const t = token as Tokens.Paragraph;
                blocks.push({
                    type: "paragraph",
                    children: convertInlineTokens(t.tokens),
                });
                break;
            }
            case "text": {
                const t = token as Tokens.Text;
                const children =
                    t.tokens && t.tokens.length > 0
                        ? convertInlineTokens(t.tokens)
                        : [{ type: "text" as const, value: t.text }];
                blocks.push({ type: "paragraph", children });
                break;
            }
            case "code": {
                const t = token as Tokens.Code;
                const language = t.lang?.trim() || undefined;
                blocks.push({
                    type: "code",
                    language,
                    value: t.text,
                });
                break;
            }
            case "blockquote": {
                const t = token as Tokens.Blockquote;
                blocks.push({
                    type: "blockquote",
                    children: convertBlockTokens(t.tokens),
                });
                break;
            }
            case "list": {
                const t = token as Tokens.List;
                blocks.push({
                    type: "list",
                    ordered: t.ordered,
                    items: t.items.map((item) =>
                        convertBlockTokens(item.tokens),
                    ),
                });
                break;
            }
            case "table": {
                const t = token as Tokens.Table;
                blocks.push({
                    type: "table",
                    headers: t.header.map((cell) =>
                        convertInlineTokens(cell.tokens),
                    ),
                    rows: t.rows.map((row) =>
                        row.map((cell) => convertInlineTokens(cell.tokens)),
                    ),
                });
                break;
            }
            case "hr": {
                blocks.push({ type: "hr" });
                break;
            }
            case "html": {
                const t = token as Tokens.HTML;
                const trimmed = t.text.trim();
                if (trimmed.length > 0) {
                    blocks.push({
                        type: "paragraph",
                        children: [{ type: "text", value: trimmed }],
                    });
                }
                break;
            }
            default: {
                if ("raw" in token && typeof token.raw === "string") {
                    const trimmed = token.raw.trim();
                    if (trimmed.length > 0) {
                        blocks.push({
                            type: "paragraph",
                            children: [{ type: "text", value: trimmed }],
                        });
                    }
                }
                break;
            }
        }
    }

    return blocks;
}

/**
 * Parses inline Markdown syntax via `marked`'s GFM lexer into a safe AST
 * without HTML injection or throwing on partial streaming tokens.
 */
export function parseMarkdownInline(source: string): readonly MarkdownInline[] {
    if (source.length === 0) return [];
    return convertInlineTokens(Lexer.lexInline(source, MARKED_OPTIONS));
}

/**
 * Parses a CommonMark + GFM Markdown document (including partial/streaming LLM
 * output) via `marked.lexer()` into a framework-agnostic block AST suitable for
 * rendering with MDX components.
 */
export function parseMarkdown(source: string): readonly MarkdownBlock[] {
    if (source.trim().length === 0) return [];
    return convertBlockTokens(markedInstance.lexer(source));
}
