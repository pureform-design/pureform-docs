import type { EditSourceConfig } from "./edit-source.js";
import { resolveSourceFileUrl } from "./edit-source.js";

export interface CodeCiteProps {
    /** Repository-relative or page-relative source file path, e.g. `"packages/core/src/source.ts"`. */
    readonly path?: string | undefined;
    /** Optional single line number, e.g. `42` or `"42"`. */
    readonly line?: string | number | undefined;
    /** Optional line number or line range, e.g. `"42"` or `"120-165"`. */
    readonly lines?: string | number | undefined;
    /** Optional symbol name or breadcrumb referenced at this location, e.g. `"DocsPage > resolveEditSource"`. */
    readonly symbol?: string | undefined;
    /** Optional git commit SHA or ref overriding the build-time commit SHA. */
    readonly commit?: string | undefined;
    /** Explicit URL to the source code. Auto-resolved from `path` + `editSource` + `commit` when omitted. */
    readonly href?: string | undefined;
    /** Optional custom display label overriding the default `symbol` / `path` formatting. */
    readonly label?: string | undefined;
    /** Optional note or context shown alongside the citation in emitted Markdown. */
    readonly note?: string | undefined;
}

export interface CodeCiteFormatOptions {
    readonly editSource?: EditSourceConfig | undefined;
    /** Build-time git commit SHA (e.g. from `git rev-parse HEAD`) for canonical permalink URLs. */
    readonly commit?: string | undefined;
    /** Repo-relative POSIX path of the current docs page (used to resolve `./` and `../` paths). */
    readonly pageRepoPath?: string | undefined;
    /** Emit compact inline Markdown instead of a block citation. Defaults to `false`. */
    readonly inline?: boolean | undefined;
}

/**
 * Normalize a source path into a canonical repo-relative POSIX path.
 * Resolves `./` and `../` segments relative to `pageRepoPath` when provided.
 */
export function normalizeCanonicalRepoPath(
    rawPath: string,
    pageRepoPath?: string | undefined,
): string {
    const posix = rawPath.trim().replace(/\\/g, "/");
    if (!posix) return "";

    let combined: string;
    if (pageRepoPath && (posix.startsWith("./") || posix.startsWith("../"))) {
        const cleanPage = pageRepoPath.replace(/\\/g, "/").replace(/^\/+/, "");
        const lastSlash = cleanPage.lastIndexOf("/");
        const baseDir = lastSlash >= 0 ? cleanPage.slice(0, lastSlash) : "";
        combined = baseDir ? `${baseDir}/${posix}` : posix;
    } else {
        combined = posix.replace(/^\/+/, "");
    }

    const parts: string[] = [];
    for (const seg of combined.split("/")) {
        if (!seg || seg === ".") continue;
        if (seg === "..") {
            if (parts.length > 0) parts.pop();
        } else {
            parts.push(seg);
        }
    }
    return parts.join("/");
}

function normalizeLines(
    lines: string | number | undefined,
    line: string | number | undefined,
): string | undefined {
    const raw = lines ?? line;
    if (raw === undefined || raw === null) return undefined;
    const str = String(raw).trim();
    return str || undefined;
}

/**
 * Format a `<CodeCite>` reference into clean Markdown for machine and LLM readers.
 */
export function formatCodeCiteMarkdown(
    props: CodeCiteProps,
    options: CodeCiteFormatOptions = {},
): string {
    const rawPath = props.path?.trim();
    const path = rawPath
        ? normalizeCanonicalRepoPath(rawPath, options.pageRepoPath)
        : undefined;
    const lines = normalizeLines(props.lines, props.line);
    const symbol = props.symbol?.trim();
    const label = props.label?.trim();
    const note = props.note?.trim();
    const ref = props.commit?.trim() || options.commit?.trim();

    const resolvedHref =
        props.href?.trim() ||
        (path
            ? resolveSourceFileUrl(path, lines, options.editSource, { ref })
            : undefined);

    const location = path ? (lines ? `${path}:${lines}` : path) : undefined;

    let display = label;
    if (!display) {
        if (symbol && location) {
            display = `\`${symbol}\` (\`${location}\`)`;
        } else if (location) {
            display = `\`${location}\``;
        } else if (symbol) {
            display = `\`${symbol}\``;
        } else if (resolvedHref) {
            display = resolvedHref;
        }
    }

    if (!display && !note) return "";

    const linkPart =
        resolvedHref && display
            ? `[${display}](${resolvedHref})`
            : (display ?? "");

    if (options.inline) {
        if (linkPart && note) return `${linkPart} (${note})`;
        return linkPart || note || "";
    }

    if (linkPart && note) {
        return `> Source: ${linkPart} — ${note}`;
    }
    if (linkPart) {
        return `> Source: ${linkPart}`;
    }
    return `> Source: ${note}`;
}

interface MdxNodeLike {
    readonly type: string;
    readonly name?: string | null | undefined;
    readonly value?: string | undefined;
    readonly children?: readonly MdxNodeLike[] | undefined;
}

interface MdxHandlerContextLike {
    transformChildren(children: readonly MdxNodeLike[] | undefined): unknown[];
    ensureFlow(nodes: unknown[]): unknown[];
    getAttr(node: MdxNodeLike, name: string): string | undefined;
    getNumberAttr(node: MdxNodeLike, name: string): number | undefined;
    text(children: readonly MdxNodeLike[] | undefined): string;
}

export type MdxDowngradeHandler = (
    node: MdxNodeLike,
    ctx: MdxHandlerContextLike,
) => unknown[];

function buildCiteMdastNodes(
    props: CodeCiteProps,
    options: CodeCiteFormatOptions,
): unknown[] {
    const rawPath = props.path?.trim();
    const path = rawPath
        ? normalizeCanonicalRepoPath(rawPath, options.pageRepoPath)
        : undefined;
    const lines = normalizeLines(props.lines, props.line);
    const symbol = props.symbol?.trim();
    const label = props.label?.trim();
    const note = props.note?.trim();
    const ref = props.commit?.trim() || options.commit?.trim();

    const resolvedHref =
        props.href?.trim() ||
        (path
            ? resolveSourceFileUrl(path, lines, options.editSource, { ref })
            : undefined);

    const location = path ? (lines ? `${path}:${lines}` : path) : undefined;

    const labelChildren: unknown[] = [];
    if (label) {
        labelChildren.push({ type: "text", value: label });
    } else if (symbol && location) {
        labelChildren.push(
            { type: "inlineCode", value: symbol },
            { type: "text", value: " (" },
            { type: "inlineCode", value: location },
            { type: "text", value: ")" },
        );
    } else if (location) {
        labelChildren.push({ type: "inlineCode", value: location });
    } else if (symbol) {
        labelChildren.push({ type: "inlineCode", value: symbol });
    } else if (resolvedHref) {
        labelChildren.push({ type: "text", value: resolvedHref });
    }

    if (labelChildren.length === 0 && !note) return [];

    const inlineNodes: unknown[] = [];
    if (resolvedHref && labelChildren.length > 0) {
        inlineNodes.push({
            type: "link",
            url: resolvedHref,
            children: labelChildren,
        });
    } else if (labelChildren.length > 0) {
        inlineNodes.push(...labelChildren);
    }

    if (options.inline) {
        if (note) {
            if (inlineNodes.length > 0) {
                inlineNodes.push({ type: "text", value: ` (${note})` });
            } else {
                inlineNodes.push({ type: "text", value: note });
            }
        }
        return inlineNodes;
    }

    const paragraphChildren: unknown[] = [{ type: "text", value: "Source: " }];
    if (inlineNodes.length > 0) {
        paragraphChildren.push(...inlineNodes);
        if (note) {
            paragraphChildren.push({ type: "text", value: ` — ${note}` });
        }
    } else if (note) {
        paragraphChildren.push({ type: "text", value: note });
    }

    return [
        {
            type: "blockquote",
            children: [
                {
                    type: "paragraph",
                    children: paragraphChildren,
                },
            ],
        },
    ];
}

/**
 * Create `@pureform-mdx/core/markdown` downgrade handlers for `<CodeCite>` and `<LlmOnly>`.
 */
export function createCodeCiteMarkdownHandlers(
    options: {
        readonly editSource?: EditSourceConfig | undefined;
        readonly commit?: string | undefined;
        readonly pageRepoPath?: string | undefined;
    } = {},
): Readonly<Record<string, MdxDowngradeHandler>> {
    return {
        LlmOnly: (node, ctx) => {
            const children = ctx.transformChildren(node.children);
            return node.type === "mdxJsxFlowElement"
                ? ctx.ensureFlow(children)
                : children;
        },
        CodeCite: (node, ctx) => {
            const rawLines =
                ctx.getAttr(node, "lines") ?? ctx.getNumberAttr(node, "lines");
            const rawLine =
                ctx.getAttr(node, "line") ?? ctx.getNumberAttr(node, "line");
            const noteAttr = ctx.getAttr(node, "note");
            const childrenText = ctx.text(node.children);
            const props: CodeCiteProps = {
                path: ctx.getAttr(node, "path"),
                line: rawLine,
                lines: rawLines,
                symbol: ctx.getAttr(node, "symbol"),
                commit: ctx.getAttr(node, "commit") ?? ctx.getAttr(node, "ref"),
                href: ctx.getAttr(node, "href"),
                label: ctx.getAttr(node, "label"),
                note: noteAttr ?? (childrenText || undefined),
            };
            const inline = node.type === "mdxJsxTextElement";
            return buildCiteMdastNodes(props, {
                editSource: options.editSource,
                commit: options.commit,
                pageRepoPath: options.pageRepoPath,
                inline,
            });
        },
    };
}

const ATTR_RE = /([a-zA-Z_][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g;

function parseDirectiveAttrs(raw: string): CodeCiteProps {
    const map: Record<string, string> = {};
    for (const match of raw.matchAll(ATTR_RE)) {
        const key = match[1];
        const value = match[2] ?? match[3] ?? match[4];
        if (key && value !== undefined) {
            map[key] = value;
        }
    }
    return {
        path: map.path,
        line: map.line,
        lines: map.lines,
        symbol: map.symbol,
        commit: map.commit ?? map.ref,
        href: map.href,
        label: map.label,
        note: map.note,
    };
}

const CITE_DIRECTIVE_RE =
    /(?:<!--\s*code:cite\b([\s\S]*?)-->|\{\/\*\s*code:cite\b([\s\S]*?)\*\/\})/g;

const ONLY_DIRECTIVE_RE =
    /(?:<!--\s*llm:only\b([\s\S]*?)-->|\{\/\*\s*llm:only\b([\s\S]*?)\*\/\})/g;

const FENCE_LINE_RE = /^(\s*)(`{3,}|~{3,})/;

function transformOutsideFences(
    source: string,
    transform: (segment: string) => string,
): string {
    const lines = source.split(/\r?\n/);
    const out: string[] = [];
    let buffer: string[] = [];
    let activeFenceChar: string | undefined;
    let activeFenceLen = 0;

    const flushBuffer = () => {
        if (buffer.length === 0) return;
        out.push(transform(buffer.join("\n")));
        buffer = [];
    };

    for (const line of lines) {
        const match = FENCE_LINE_RE.exec(line);
        if (!activeFenceChar) {
            if (match?.[2]) {
                flushBuffer();
                activeFenceChar = match[2][0];
                activeFenceLen = match[2].length;
                out.push(line);
            } else {
                buffer.push(line);
            }
        } else {
            out.push(line);
            if (
                match?.[2] &&
                match[2][0] === activeFenceChar &&
                match[2].length >= activeFenceLen &&
                line.trim().slice(match[2].length).trim() === ""
            ) {
                activeFenceChar = undefined;
                activeFenceLen = 0;
            }
        }
    }

    flushBuffer();
    return out.join("\n");
}

/**
 * Expand hidden code-citation and LLM-only comment directives in raw MDX/Markdown
 * source into standard Markdown for emitted outputs (`.md`, `llms.txt`, `llms-full.txt`).
 *
 * Supported syntaxes (invisible in rendered HTML/MDX):
 * - `{/* code:cite path="..." lines="10-20" symbol="foo" href="..." note="..." *\/}`
 * - `<!-- code:cite path="..." lines="10-20" symbol="foo" href="..." note="..." -->`
 * - `{/* llm:only ... *\/}`
 * - `<!-- llm:only ... -->`
 */
export function expandCodeCiteDirectives(
    rawSource: string,
    options: {
        readonly editSource?: EditSourceConfig | undefined;
        readonly commit?: string | undefined;
        readonly pageRepoPath?: string | undefined;
    } = {},
): string {
    return transformOutsideFences(rawSource, (segment) => {
        const withCites = segment.replace(
            CITE_DIRECTIVE_RE,
            (
                _full,
                htmlAttrs: string | undefined,
                mdxAttrs: string | undefined,
                offset: number,
                fullStr: string,
            ) => {
                const attrs = parseDirectiveAttrs(htmlAttrs ?? mdxAttrs ?? "");
                const before = fullStr.slice(0, offset);
                const lastNewline = before.lastIndexOf("\n");
                const linePrefix = before.slice(lastNewline + 1);
                const inline = linePrefix.trim().length > 0;
                return formatCodeCiteMarkdown(attrs, {
                    editSource: options.editSource,
                    commit: options.commit,
                    pageRepoPath: options.pageRepoPath,
                    inline,
                });
            },
        );

        return withCites.replace(
            ONLY_DIRECTIVE_RE,
            (
                _full,
                htmlBody: string | undefined,
                mdxBody: string | undefined,
            ) => {
                const body = (htmlBody ?? mdxBody ?? "").trim();
                return body;
            },
        );
    });
}

/**
 * Strip `<LlmOnly>` and `<CodeCite>` elements from raw MDX source before
 * extracting human-visible TOC headings so hidden notes never pollute the TOC.
 */
export function stripCodeCiteForToc(rawSource: string): string {
    return transformOutsideFences(rawSource, (segment) =>
        segment
            .replace(/<LlmOnly\b[^>]*>[\s\S]*?<\/LlmOnly>/g, "")
            .replace(/<CodeCite\b[^>]*\/>/g, "")
            .replace(/<CodeCite\b[^>]*>[\s\S]*?<\/CodeCite>/g, ""),
    );
}
