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

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/;
const FENCE_RE = /^(`{3,}|~{3,})\s*([^\s`~]*)\s*$/;
const HR_RE = /^(?:[-*_]\s*){3,}$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const UL_ITEM_RE = /^(\s*)[-*+]\s+(.*)$/;
const OL_ITEM_RE = /^(\s*)\d+[.)]\s+(.*)$/;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/;

function splitTableRow(line: string): string[] {
    let trimmed = line.trim();
    if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
    if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
    return trimmed.split("|").map((cell) => cell.trim());
}

function isBlockStart(lines: readonly string[], index: number): boolean {
    const line = lines[index] ?? "";
    if (line.trim().length === 0) return true;
    if (FENCE_RE.test(line)) return true;
    if (HEADING_RE.test(line)) return true;
    if (HR_RE.test(line.trim())) return true;
    if (BLOCKQUOTE_RE.test(line)) return true;
    if (UL_ITEM_RE.test(line) || OL_ITEM_RE.test(line)) return true;
    if (
        line.includes("|") &&
        index + 1 < lines.length &&
        TABLE_SEP_RE.test(lines[index + 1] ?? "")
    ) {
        return true;
    }
    return false;
}

/**
 * Parses inline Markdown syntax (inline code, links, bold, italic, strikethrough,
 * and line breaks) into a safe AST without throwing on incomplete streaming tokens.
 */
export function parseMarkdownInline(source: string): readonly MarkdownInline[] {
    const nodes: MarkdownInline[] = [];
    let buffer = "";
    let i = 0;

    const flush = () => {
        if (buffer.length > 0) {
            nodes.push({ type: "text", value: buffer });
            buffer = "";
        }
    };

    while (i < source.length) {
        const ch = source[i]!;

        // Escaped punctuation
        if (ch === "\\" && i + 1 < source.length) {
            const next = source[i + 1]!;
            if ("\\`*_{}[]()#+-.!~|<>".includes(next)) {
                buffer += next;
                i += 2;
                continue;
            }
        }

        // Hard or soft line break
        if (ch === "\n") {
            flush();
            nodes.push({ type: "break" });
            i += 1;
            continue;
        }

        // Inline code: `...`
        if (ch === "`") {
            let ticks = 1;
            while (source[i + ticks] === "`") ticks++;
            const fence = "`".repeat(ticks);
            const closeIdx = source.indexOf(fence, i + ticks);
            if (closeIdx !== -1) {
                flush();
                nodes.push({
                    type: "code",
                    value: source.slice(i + ticks, closeIdx).trim(),
                });
                i = closeIdx + ticks;
                continue;
            }
        }

        // Link: [label](href)
        if (ch === "[") {
            const closeBracket = source.indexOf("]", i + 1);
            if (closeBracket !== -1 && source[closeBracket + 1] === "(") {
                const closeParen = source.indexOf(")", closeBracket + 2);
                if (closeParen !== -1) {
                    const label = source.slice(i + 1, closeBracket);
                    const rawHref = source.slice(closeBracket + 2, closeParen);
                    const safeHref = sanitizeMarkdownHref(rawHref);
                    if (safeHref) {
                        flush();
                        nodes.push({
                            type: "link",
                            href: safeHref,
                            children: parseMarkdownInline(label),
                        });
                        i = closeParen + 1;
                        continue;
                    }
                }
            }
        }

        // Bold + italic: ***...***
        if (source.startsWith("***", i)) {
            const closeIdx = source.indexOf("***", i + 3);
            if (closeIdx !== -1 && closeIdx > i + 3) {
                flush();
                nodes.push({
                    type: "strong",
                    children: [
                        {
                            type: "em",
                            children: parseMarkdownInline(
                                source.slice(i + 3, closeIdx),
                            ),
                        },
                    ],
                });
                i = closeIdx + 3;
                continue;
            }
        }

        // Bold: **...** or __...__
        if (source.startsWith("**", i) || source.startsWith("__", i)) {
            const marker = source.slice(i, i + 2);
            const closeIdx = source.indexOf(marker, i + 2);
            if (closeIdx !== -1 && closeIdx > i + 2) {
                flush();
                nodes.push({
                    type: "strong",
                    children: parseMarkdownInline(
                        source.slice(i + 2, closeIdx),
                    ),
                });
                i = closeIdx + 2;
                continue;
            }
        }

        // Strikethrough: ~~...~~
        if (source.startsWith("~~", i)) {
            const closeIdx = source.indexOf("~~", i + 2);
            if (closeIdx !== -1 && closeIdx > i + 2) {
                flush();
                nodes.push({
                    type: "del",
                    children: parseMarkdownInline(
                        source.slice(i + 2, closeIdx),
                    ),
                });
                i = closeIdx + 2;
                continue;
            }
        }

        // Italic: *...* or _..._ (avoid mid-word underscores like foo_bar_baz)
        if (
            (ch === "*" || ch === "_") &&
            source[i + 1] !== ch &&
            source[i + 1] !== " " &&
            (ch !== "_" || i === 0 || !/[A-Za-z0-9]/.test(source[i - 1] ?? ""))
        ) {
            const closeIdx = source.indexOf(ch, i + 1);
            if (
                closeIdx !== -1 &&
                closeIdx > i + 1 &&
                source[closeIdx - 1] !== " " &&
                (ch !== "_" ||
                    closeIdx + 1 >= source.length ||
                    !/[A-Za-z0-9]/.test(source[closeIdx + 1] ?? ""))
            ) {
                flush();
                nodes.push({
                    type: "em",
                    children: parseMarkdownInline(
                        source.slice(i + 1, closeIdx),
                    ),
                });
                i = closeIdx + 1;
                continue;
            }
        }

        buffer += ch;
        i += 1;
    }

    flush();
    return nodes;
}

/**
 * Parses a Markdown document (including partial/streaming LLM output) into a
 * framework-agnostic block AST suitable for rendering with MDX components.
 */
export function parseMarkdown(source: string): readonly MarkdownBlock[] {
    const normalized = source.replace(/\r\n?/g, "\n");
    const lines = normalized.split("\n");
    const blocks: MarkdownBlock[] = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i]!;

        if (line.trim().length === 0) {
            i += 1;
            continue;
        }

        // Fenced code block (handles unclosed fences during streaming)
        const fenceMatch = FENCE_RE.exec(line);
        if (fenceMatch) {
            const fenceChar = fenceMatch[1]![0]!;
            const fenceLen = fenceMatch[1]!.length;
            const language = fenceMatch[2]?.trim() || undefined;
            const codeLines: string[] = [];
            i += 1;
            while (i < lines.length) {
                const candidate = lines[i]!;
                const closeMatch = FENCE_RE.exec(candidate);
                if (
                    closeMatch &&
                    closeMatch[1]![0] === fenceChar &&
                    closeMatch[1]!.length >= fenceLen &&
                    !closeMatch[2]
                ) {
                    i += 1;
                    break;
                }
                codeLines.push(candidate);
                i += 1;
            }
            blocks.push({
                type: "code",
                language,
                value: codeLines.join("\n"),
            });
            continue;
        }

        // ATX Heading
        const headingMatch = HEADING_RE.exec(line);
        if (headingMatch) {
            const depth = Math.min(6, Math.max(1, headingMatch[1]!.length)) as
                | 1
                | 2
                | 3
                | 4
                | 5
                | 6;
            blocks.push({
                type: "heading",
                depth,
                children: parseMarkdownInline(headingMatch[2]!),
            });
            i += 1;
            continue;
        }

        // Horizontal rule
        if (HR_RE.test(line.trim())) {
            blocks.push({ type: "hr" });
            i += 1;
            continue;
        }

        // Blockquote
        if (BLOCKQUOTE_RE.test(line)) {
            const quoteLines: string[] = [];
            while (i < lines.length) {
                const match = BLOCKQUOTE_RE.exec(lines[i]!);
                if (!match) break;
                quoteLines.push(match[1]!);
                i += 1;
            }
            blocks.push({
                type: "blockquote",
                children: parseMarkdown(quoteLines.join("\n")),
            });
            continue;
        }

        // GFM Table
        if (
            line.includes("|") &&
            i + 1 < lines.length &&
            TABLE_SEP_RE.test(lines[i + 1]!)
        ) {
            const headers = splitTableRow(line).map((cell) =>
                parseMarkdownInline(cell),
            );
            i += 2;
            const rows: (readonly MarkdownInline[])[][] = [];
            while (i < lines.length) {
                const rowLine = lines[i]!;
                if (rowLine.trim().length === 0 || !rowLine.includes("|")) {
                    break;
                }
                rows.push(
                    splitTableRow(rowLine).map((cell) =>
                        parseMarkdownInline(cell),
                    ),
                );
                i += 1;
            }
            blocks.push({ type: "table", headers, rows });
            continue;
        }

        // Unordered or ordered list
        const ulMatch = UL_ITEM_RE.exec(line);
        const olMatch = ulMatch ? null : OL_ITEM_RE.exec(line);
        if (ulMatch || olMatch) {
            const ordered = olMatch !== null;
            const itemRe = ordered ? OL_ITEM_RE : UL_ITEM_RE;
            const items: (readonly MarkdownBlock[])[] = [];

            while (i < lines.length) {
                const match = itemRe.exec(lines[i]!);
                if (!match) break;
                const itemLines: string[] = [match[2]!];
                i += 1;
                while (i < lines.length) {
                    const nextLine = lines[i]!;
                    if (nextLine.trim().length === 0) break;
                    if (itemRe.test(nextLine)) break;
                    if (
                        (ordered ? UL_ITEM_RE : OL_ITEM_RE).test(nextLine) &&
                        !nextLine.startsWith("  ")
                    ) {
                        break;
                    }
                    if (isBlockStart(lines, i) && !nextLine.startsWith("  ")) {
                        break;
                    }
                    itemLines.push(nextLine.replace(/^\s{1,4}/, ""));
                    i += 1;
                }
                items.push(parseMarkdown(itemLines.join("\n")));
            }

            blocks.push({ type: "list", ordered, items });
            continue;
        }

        // Paragraph
        const paraLines: string[] = [line];
        i += 1;
        while (i < lines.length && !isBlockStart(lines, i)) {
            paraLines.push(lines[i]!);
            i += 1;
        }
        blocks.push({
            type: "paragraph",
            children: parseMarkdownInline(paraLines.join("\n")),
        });
    }

    return blocks;
}
