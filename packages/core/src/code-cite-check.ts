import { normalizeCanonicalRepoPath, type CodeCiteProps } from "./code-cite.js";

export type CodeCiteIssueReason =
    | "missing-path"
    | "missing-file"
    | "invalid-line-range"
    | "line-out-of-range"
    | "missing-symbol"
    | "invalid-commit";

export interface CodeCiteIssue {
    /** Docs-relative path of the page containing the citation. */
    readonly filePath: string;
    /** 1-based line number of the citation inside the docs page. */
    readonly line: number;
    readonly reason: CodeCiteIssueReason;
    readonly message: string;
    readonly citation: CodeCiteProps;
    readonly canonicalPath?: string | undefined;
}

export interface CodeCiteSymbolContext {
    /** Canonical repo-relative path of the cited file (e.g. `packages/core/src/source.ts`). */
    readonly canonicalPath: string;
    /** Full UTF-8 contents of the cited file. */
    readonly content: string;
    /** Parsed breadcrumb segments split on `>` (e.g. `["MyClass", "myMethod"]`). */
    readonly segments: readonly string[];
    /** Optional 1-based inclusive line range cited on `<CodeCite>` (only when valid and in bounds). */
    readonly lineRange?:
        | { readonly start: number; readonly end: number }
        | undefined;
}

/**
 * Custom symbol verifier (for example AST-backed via Tree-sitter).
 * Return `true` when valid, `false` when invalid, or `undefined` to fall back
 * to the built-in lexical identifier check (e.g. for unsupported extensions).
 */
export type CodeCiteSymbolVerifier = (
    ctx: CodeCiteSymbolContext,
) => boolean | undefined;

export interface CodeCiteCheckOptions {
    /**
     * How Vite handles invalid code citations at build time:
     * - `"warn"` (default): emit a build warning
     * - `"error"`: fail the build
     * - `"ignore"`: skip citation validation
     */
    readonly onInvalidCite?: "warn" | "error" | "ignore" | undefined;
    /** Verify that cited `path` files exist in the repository. Defaults to `true`. */
    readonly checkPaths?: boolean | undefined;
    /** Verify that `line` / `lines` ranges are well-formed and within file bounds. Defaults to `true`. */
    readonly checkLines?: boolean | undefined;
    /** Verify that `symbol` (and `A > B` breadcrumbs) appear in the cited file / range. Defaults to `true`. */
    readonly checkSymbols?: boolean | undefined;
    /**
     * Symbol verification strategy:
     * - `"ast"` (default): use AST-backed `verifySymbol` when available, falling back to lexical for unsupported extensions
     * - `"lexical"`: always use the lightweight identifier-boundary regex check
     */
    readonly symbolMode?: "ast" | "lexical" | undefined;
    /** Optional custom symbol verifier overriding the default verifier when `symbolMode !== "lexical"`. */
    readonly verifySymbol?: CodeCiteSymbolVerifier | undefined;
    /**
     * Verify explicit `commit` overrides on `<CodeCite commit="..." />`.
     * Defaults to `false` (shallow clones may not contain arbitrary historical commits).
     */
    readonly checkCommits?: boolean | undefined;
    /** Docs file paths or cited source paths (prefix or RegExp) to skip during validation. */
    readonly ignore?: readonly (string | RegExp)[] | undefined;
}

export interface CodeCiteFileReader {
    /** Return the UTF-8 contents of a canonical repo-relative file path, or `undefined` if missing. */
    readFile(canonicalRepoPath: string): string | undefined;
    /** Optional git ref/commit verifier used when `checkCommits: true`. */
    verifyCommit?(ref: string): boolean;
    /** Optional default symbol verifier (for example Tree-sitter AST verification in Vite). */
    verifySymbol?: CodeCiteSymbolVerifier | undefined;
}

export interface ExtractedCodeCitation {
    /** 1-based line number in the docs page where the citation starts. */
    readonly line: number;
    readonly props: CodeCiteProps;
    readonly canonicalPath?: string | undefined;
}

export interface CodeCitePageInput {
    /** Docs-relative file path of the page (for issue reporting). */
    readonly filePath: string;
    /** Repo-relative POSIX path of the docs page (for resolving `./` and `../`). */
    readonly pageRepoPath?: string | undefined;
    /** Raw MDX/Markdown source of the page. */
    readonly rawSource: string;
}

const FENCE_LINE_RE = /^(\s*)(`{3,}|~{3,})/;
const JSX_TAG_RE = /<CodeCite\b([\s\S]*?)(?:\/>|>([\s\S]*?)<\/CodeCite>)/g;
const COMMENT_DIRECTIVE_RE =
    /(?:<!--\s*code:cite\b([\s\S]*?)-->|\{\/\*\s*code:cite\b([\s\S]*?)\*\/\})/g;
const ATTR_RE =
    /([a-zA-Z_][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)'|(\d+))\s*\}|([^\s"'/>]+))/g;

function parseAttrs(raw: string): CodeCiteProps {
    const map: Record<string, string> = {};
    for (const match of raw.matchAll(ATTR_RE)) {
        const key = match[1];
        const value =
            match[2] ??
            match[3] ??
            match[4] ??
            match[5] ??
            match[6] ??
            match[7];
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

function lineNumberAtOffset(source: string, offset: number): number {
    let line = 1;
    for (let i = 0; i < offset && i < source.length; i++) {
        if (source.charCodeAt(i) === 10) line += 1;
    }
    return line;
}

const INLINE_CODE_RE = /`[^`\n]*`/g;

/**
 * Strip fenced code blocks and inline code spans while preserving newline
 * positions so line numbers remain exact when scanning raw MDX/Markdown.
 */
function blankFencedCodeBlocks(source: string): string {
    const lines = source.split(/\r?\n/);
    const out: string[] = [];
    let activeFenceChar: string | undefined;
    let activeFenceLen = 0;

    for (const line of lines) {
        const match = FENCE_LINE_RE.exec(line);
        if (!activeFenceChar) {
            if (match?.[2]) {
                activeFenceChar = match[2][0];
                activeFenceLen = match[2].length;
                out.push("");
            } else {
                out.push(
                    line.replace(INLINE_CODE_RE, (m) => " ".repeat(m.length)),
                );
            }
        } else {
            out.push("");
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

    return out.join("\n");
}

/**
 * Extract all `<CodeCite>` JSX elements and `code:cite` comment directives
 * outside fenced code blocks along with their 1-based line numbers.
 */
export function extractCodeCitations(
    rawSource: string,
    pageRepoPath?: string | undefined,
): readonly ExtractedCodeCitation[] {
    const cleaned = blankFencedCodeBlocks(rawSource);
    const extracted: ExtractedCodeCitation[] = [];

    const pushProps = (props: CodeCiteProps, offset: number) => {
        const rawPath = props.path?.trim();
        const canonicalPath = rawPath
            ? normalizeCanonicalRepoPath(rawPath, pageRepoPath)
            : undefined;
        extracted.push({
            line: lineNumberAtOffset(cleaned, offset),
            props,
            ...(canonicalPath ? { canonicalPath } : {}),
        });
    };

    JSX_TAG_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = JSX_TAG_RE.exec(cleaned)) !== null) {
        const props = parseAttrs(match[1] ?? "");
        pushProps(props, match.index);
    }

    COMMENT_DIRECTIVE_RE.lastIndex = 0;
    while ((match = COMMENT_DIRECTIVE_RE.exec(cleaned)) !== null) {
        const props = parseAttrs(match[1] ?? match[2] ?? "");
        pushProps(props, match.index);
    }

    extracted.sort((a, b) => a.line - b.line);
    return extracted;
}

function isIgnored(
    value: string,
    ignore: readonly (string | RegExp)[] | undefined,
): boolean {
    if (!ignore || ignore.length === 0) return false;
    return ignore.some((rule) =>
        typeof rule === "string" ? value.startsWith(rule) : rule.test(value),
    );
}

interface ParsedLineRange {
    readonly start: number;
    readonly end: number;
}

function parseLineRange(raw: string): ParsedLineRange | undefined {
    const trimmed = raw.trim();
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(trimmed);
    if (!match?.[1]) return undefined;
    const start = Number.parseInt(match[1], 10);
    const end = match[2] ? Number.parseInt(match[2], 10) : start;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return undefined;
    if (start < 1 || end < start) return undefined;
    return { start, end };
}

function escapeRegExp(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsSymbol(haystack: string, segment: string): boolean {
    const trimmed = segment.trim();
    if (!trimmed) return true;
    if (/^[\w$]+$/.test(trimmed)) {
        const re = new RegExp(`(?<![\\w$])${escapeRegExp(trimmed)}(?![\\w$])`);
        return re.test(haystack);
    }
    return haystack.includes(trimmed);
}

const COMMIT_REF_RE = /^[0-9a-f]{7,40}$|^[\w./-]+$/i;

/**
 * Validate `<CodeCite>` and `code:cite` references across docs pages against
 * repository files, line counts, symbols, and optional commit refs.
 */
export function validateCodeCitations(
    pages: readonly CodeCitePageInput[],
    reader: CodeCiteFileReader,
    options: CodeCiteCheckOptions = {},
): readonly CodeCiteIssue[] {
    if (options.onInvalidCite === "ignore") return [];

    const checkPaths = options.checkPaths ?? true;
    const checkLines = options.checkLines ?? true;
    const checkSymbols = options.checkSymbols ?? true;
    const checkCommits = options.checkCommits ?? false;
    const symbolMode = options.symbolMode ?? "ast";
    const symbolVerifier =
        symbolMode === "lexical"
            ? undefined
            : (options.verifySymbol ?? reader.verifySymbol);
    const ignore = options.ignore;

    const issues: CodeCiteIssue[] = [];
    const fileCache = new Map<string, string | undefined>();
    const fileLinesCache = new Map<string, readonly string[]>();

    const getFile = (canonicalPath: string): string | undefined => {
        if (fileCache.has(canonicalPath)) return fileCache.get(canonicalPath);
        const content = reader.readFile(canonicalPath);
        fileCache.set(canonicalPath, content);
        return content;
    };

    const getFileLines = (
        canonicalPath: string,
        content: string,
    ): readonly string[] => {
        let lines = fileLinesCache.get(canonicalPath);
        if (!lines) {
            lines = content.split(/\r?\n/);
            fileLinesCache.set(canonicalPath, lines);
        }
        return lines;
    };

    for (const page of pages) {
        if (isIgnored(page.filePath, ignore)) continue;
        const citations = extractCodeCitations(
            page.rawSource,
            page.pageRepoPath,
        );

        for (const cite of citations) {
            const { props, canonicalPath, line } = cite;

            if (canonicalPath && isIgnored(canonicalPath, ignore)) continue;
            if (props.path && isIgnored(props.path, ignore)) continue;

            if (!canonicalPath && !props.href?.trim()) {
                issues.push({
                    filePath: page.filePath,
                    line,
                    reason: "missing-path",
                    message:
                        "CodeCite requires either a `path` or an explicit `href`.",
                    citation: props,
                });
                continue;
            }

            if (checkCommits && props.commit?.trim()) {
                const ref = props.commit.trim();
                const valid = reader.verifyCommit
                    ? reader.verifyCommit(ref)
                    : COMMIT_REF_RE.test(ref);
                if (!valid) {
                    issues.push({
                        filePath: page.filePath,
                        line,
                        reason: "invalid-commit",
                        message: `Commit/ref "${ref}" could not be verified.`,
                        citation: props,
                        ...(canonicalPath ? { canonicalPath } : {}),
                    });
                }
            }

            const rawLinesValue = props.lines ?? props.line;
            const rawLinesStr =
                rawLinesValue !== undefined && rawLinesValue !== null
                    ? String(rawLinesValue).trim()
                    : undefined;

            let parsedRange: ParsedLineRange | undefined;
            if (checkLines && rawLinesStr) {
                parsedRange = parseLineRange(rawLinesStr);
                if (!parsedRange) {
                    issues.push({
                        filePath: page.filePath,
                        line,
                        reason: "invalid-line-range",
                        message: `Invalid line range "${rawLinesStr}" (expected "N" or "N-M" with 1 <= N <= M).`,
                        citation: props,
                        ...(canonicalPath ? { canonicalPath } : {}),
                    });
                }
            }

            if (!canonicalPath) continue;

            const content =
                checkPaths || checkLines || checkSymbols
                    ? getFile(canonicalPath)
                    : undefined;

            if (content === undefined) {
                if (checkPaths) {
                    issues.push({
                        filePath: page.filePath,
                        line,
                        reason: "missing-file",
                        message: `Cited file "${canonicalPath}" does not exist.`,
                        citation: props,
                        canonicalPath,
                    });
                }
                continue;
            }

            const fileLines = getFileLines(canonicalPath, content);
            const totalLines = fileLines.length;

            if (checkLines && parsedRange) {
                if (parsedRange.end > totalLines) {
                    issues.push({
                        filePath: page.filePath,
                        line,
                        reason: "line-out-of-range",
                        message: `Cited line range ${rawLinesStr} exceeds "${canonicalPath}" length (${totalLines} lines).`,
                        citation: props,
                        canonicalPath,
                    });
                }
            }

            if (checkSymbols && props.symbol?.trim()) {
                const rawSymbol = props.symbol.trim();
                const segments = rawSymbol
                    .split(">")
                    .map((s) => s.trim())
                    .filter(Boolean);

                const inBoundsRange =
                    parsedRange && parsedRange.end <= totalLines
                        ? parsedRange
                        : undefined;

                const verifierResult = symbolVerifier
                    ? symbolVerifier({
                          canonicalPath,
                          content,
                          segments,
                          ...(inBoundsRange
                              ? { lineRange: inBoundsRange }
                              : {}),
                      })
                    : undefined;

                if (verifierResult === true) {
                    continue;
                }

                if (verifierResult === false) {
                    issues.push({
                        filePath: page.filePath,
                        line,
                        reason: "missing-symbol",
                        message: inBoundsRange
                            ? `Symbol "${rawSymbol}" was not found within lines ${rawLinesStr} of "${canonicalPath}".`
                            : `Symbol "${rawSymbol}" was not found in "${canonicalPath}".`,
                        citation: props,
                        canonicalPath,
                    });
                    continue;
                }

                const leafIndex = segments.length - 1;
                const rangeSlice = inBoundsRange
                    ? fileLines
                          .slice(inBoundsRange.start - 1, inBoundsRange.end)
                          .join("\n")
                    : undefined;

                for (let i = 0; i < segments.length; i++) {
                    const seg = segments[i]!;
                    if (!containsSymbol(content, seg)) {
                        issues.push({
                            filePath: page.filePath,
                            line,
                            reason: "missing-symbol",
                            message: `Symbol "${seg}" was not found in "${canonicalPath}".`,
                            citation: props,
                            canonicalPath,
                        });
                        break;
                    }
                    if (
                        i === leafIndex &&
                        rangeSlice !== undefined &&
                        !containsSymbol(rangeSlice, seg)
                    ) {
                        issues.push({
                            filePath: page.filePath,
                            line,
                            reason: "missing-symbol",
                            message: `Symbol "${seg}" was not found within lines ${rawLinesStr} of "${canonicalPath}".`,
                            citation: props,
                            canonicalPath,
                        });
                        break;
                    }
                }
            }
        }
    }

    return issues;
}

/** Format validation issues into a readable multi-line diagnostic report. */
export function formatCodeCiteIssues(issues: readonly CodeCiteIssue[]): string {
    if (issues.length === 0) return "";
    const header = `Found ${issues.length} invalid code ${issues.length === 1 ? "citation" : "citations"}:`;
    const lines = issues.map(
        (issue) =>
            `  - ${issue.filePath}:${issue.line} (${issue.reason}): ${issue.message}`,
    );
    return `${header}\n${lines.join("\n")}`;
}
