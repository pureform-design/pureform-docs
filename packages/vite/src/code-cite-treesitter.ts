import { createRequire } from "node:module";
import path from "node:path";

import type {
    CodeCiteSymbolContext,
    CodeCiteSymbolVerifier,
} from "@pureform-docs/core";

export interface AstSymbolNode {
    readonly name: string;
    /** 1-based inclusive start line. */
    readonly startLine: number;
    /** 1-based inclusive end line. */
    readonly endLine: number;
    readonly children: AstSymbolNode[];
}

export interface TreeSitterSymbolVerifierOptions {
    /**
     * Optional set of file extensions (with or without leading `.`) to preload.
     * When omitted, all bundled grammars are considered eligible on demand if
     * preloaded via `createTreeSitterSymbolVerifier`.
     */
    readonly extensions?: readonly string[] | undefined;
    /**
     * Custom or overriding Tree-sitter `.wasm` grammar file paths keyed by
     * file extension (e.g. `{ ".zig": "/abs/path/tree-sitter-zig.wasm" }`).
     */
    readonly grammars?: Readonly<Record<string, string>> | undefined;
}

interface TreeSitterPoint {
    readonly row: number;
    readonly column: number;
}

interface TreeSitterNode {
    readonly type: string;
    readonly text: string;
    readonly startPosition: TreeSitterPoint;
    readonly endPosition: TreeSitterPoint;
    readonly namedChildren: readonly TreeSitterNode[];
    childForFieldName(fieldName: string): TreeSitterNode | null;
}

interface TreeSitterTree {
    readonly rootNode: TreeSitterNode;
    delete(): void;
}

interface TreeSitterLanguage {
    readonly name?: string;
}

interface TreeSitterParserInstance {
    setLanguage(lang: TreeSitterLanguage | null): void;
    parse(input: string): TreeSitterTree | null;
    delete(): void;
}

interface TreeSitterModule {
    Parser: {
        init(options?: {
            locateFile?: (
                scriptName: string,
                scriptDirectory: string,
            ) => string;
        }): Promise<void>;
        new (): TreeSitterParserInstance;
    };
    Language: {
        load(input: string | Uint8Array): Promise<TreeSitterLanguage>;
    };
}

/**
 * Bundled `@vscode/tree-sitter-wasm` grammar filenames keyed by lowercase
 * file extension (with leading dot).
 */
export const BUNDLED_TREESITTER_GRAMMARS: Readonly<Record<string, string>> = {
    ".ts": "tree-sitter-typescript.wasm",
    ".mts": "tree-sitter-typescript.wasm",
    ".cts": "tree-sitter-typescript.wasm",
    ".tsx": "tree-sitter-tsx.wasm",
    ".js": "tree-sitter-javascript.wasm",
    ".mjs": "tree-sitter-javascript.wasm",
    ".cjs": "tree-sitter-javascript.wasm",
    ".jsx": "tree-sitter-javascript.wasm",
    ".py": "tree-sitter-python.wasm",
    ".pyi": "tree-sitter-python.wasm",
    ".rs": "tree-sitter-rust.wasm",
    ".go": "tree-sitter-go.wasm",
    ".java": "tree-sitter-java.wasm",
    ".c": "tree-sitter-cpp.wasm",
    ".h": "tree-sitter-cpp.wasm",
    ".cc": "tree-sitter-cpp.wasm",
    ".cpp": "tree-sitter-cpp.wasm",
    ".cxx": "tree-sitter-cpp.wasm",
    ".hh": "tree-sitter-cpp.wasm",
    ".hpp": "tree-sitter-cpp.wasm",
    ".hxx": "tree-sitter-cpp.wasm",
    ".cs": "tree-sitter-c-sharp.wasm",
    ".php": "tree-sitter-php.wasm",
    ".rb": "tree-sitter-ruby.wasm",
    ".sh": "tree-sitter-bash.wasm",
    ".bash": "tree-sitter-bash.wasm",
    ".zsh": "tree-sitter-bash.wasm",
    ".ps1": "tree-sitter-powershell.wasm",
    ".psm1": "tree-sitter-powershell.wasm",
    ".psd1": "tree-sitter-powershell.wasm",
    ".css": "tree-sitter-css.wasm",
    ".ini": "tree-sitter-ini.wasm",
    ".cfg": "tree-sitter-ini.wasm",
};

let runtimePromise:
    | Promise<{ ts: TreeSitterModule; wasmDir: string }>
    | undefined;
const languageCache = new Map<string, Promise<TreeSitterLanguage>>();
let sharedParser: TreeSitterParserInstance | undefined;

interface CachedSymbolEntry {
    readonly content: string;
    readonly symbols: readonly AstSymbolNode[];
}

const MAX_PARSED_SYMBOL_CACHE_ENTRIES = 500;
const parsedSymbolCache = new Map<string, CachedSymbolEntry>();

function getSharedParser(ts: TreeSitterModule): TreeSitterParserInstance {
    if (!sharedParser) {
        sharedParser = new ts.Parser();
    }
    return sharedParser;
}

function parseSymbolsCached(
    ts: TreeSitterModule,
    wasmPath: string,
    lang: TreeSitterLanguage,
    filePath: string,
    content: string,
): readonly AstSymbolNode[] | undefined {
    const cacheKey = `${wasmPath}\0${filePath}`;
    const existing = parsedSymbolCache.get(cacheKey);
    if (existing && existing.content === content) {
        return existing.symbols;
    }

    const parser = getSharedParser(ts);
    parser.setLanguage(lang);
    const tree = parser.parse(content);
    if (!tree) return undefined;

    const collected: AstSymbolNode[] = [];
    try {
        collectSymbols(tree.rootNode, collected, undefined);
    } finally {
        tree.delete();
    }

    if (
        !existing &&
        parsedSymbolCache.size >= MAX_PARSED_SYMBOL_CACHE_ENTRIES
    ) {
        const oldestKey = parsedSymbolCache.keys().next().value;
        if (oldestKey !== undefined) {
            parsedSymbolCache.delete(oldestKey);
        }
    }
    parsedSymbolCache.set(cacheKey, { content, symbols: collected });
    return collected;
}

/** Clear the module-level lazy AST symbol cache. */
export function clearTreeSitterSymbolCache(): void {
    parsedSymbolCache.clear();
}

async function getTreeSitterRuntime(): Promise<{
    ts: TreeSitterModule;
    wasmDir: string;
}> {
    if (!runtimePromise) {
        runtimePromise = (async () => {
            const req = createRequire(import.meta.url);
            const entryPath = req.resolve(
                "@vscode/tree-sitter-wasm/wasm/tree-sitter.js",
            );
            const wasmDir = path.dirname(entryPath);
            const ts = req(entryPath) as TreeSitterModule;
            await ts.Parser.init({
                locateFile: () => path.join(wasmDir, "tree-sitter.wasm"),
            });
            return { ts, wasmDir };
        })();
    }
    return runtimePromise;
}

async function loadLanguage(wasmPath: string): Promise<TreeSitterLanguage> {
    let cached = languageCache.get(wasmPath);
    if (!cached) {
        cached = (async () => {
            const { ts } = await getTreeSitterRuntime();
            return ts.Language.load(wasmPath);
        })();
        languageCache.set(wasmPath, cached);
    }
    return cached;
}

function normalizeExt(ext: string): string {
    const trimmed = ext.trim().toLowerCase();
    return trimmed.startsWith(".") ? trimmed : `.${trimmed}`;
}

function resolveGrammarPath(
    filePath: string,
    wasmDir: string,
    customGrammars?: Readonly<Record<string, string>>,
): string | undefined {
    const ext = path.extname(filePath).toLowerCase();
    if (!ext) return undefined;

    if (customGrammars) {
        for (const [key, value] of Object.entries(customGrammars)) {
            if (normalizeExt(key) === ext) {
                return value;
            }
        }
    }

    const bundled = BUNDLED_TREESITTER_GRAMMARS[ext];
    return bundled ? path.join(wasmDir, bundled) : undefined;
}

function stripSymbolDecorators(raw: string): string {
    let text = raw.trim();
    // Strip surrounding quotes on property keys / module names
    if (
        (text.startsWith('"') && text.endsWith('"')) ||
        (text.startsWith("'") && text.endsWith("'")) ||
        (text.startsWith("`") && text.endsWith("`"))
    ) {
        text = text.slice(1, -1).trim();
    }
    // Strip trailing `()` call suffix if author wrote `foo()`
    if (text.endsWith("()")) {
        text = text.slice(0, -2).trim();
    }
    // Strip generic parameter lists like `Foo<T>` -> `Foo`
    const genericIdx = text.indexOf("<");
    if (genericIdx > 0) {
        text = text.slice(0, genericIdx).trim();
    }
    return text;
}

function extractDeclaratorName(
    node: TreeSitterNode | null,
): string | undefined {
    if (!node) return undefined;
    switch (node.type) {
        case "identifier":
        case "field_identifier":
        case "type_identifier":
        case "property_identifier":
        case "shorthand_property_identifier":
        case "shorthand_property_identifier_pattern":
        case "constant":
        case "name":
        case "variable_name":
        case "word":
            return stripSymbolDecorators(node.text);
        case "qualified_identifier":
        case "scoped_identifier":
        case "scoped_type_identifier": {
            const nameChild = node.childForFieldName("name");
            if (nameChild) return extractDeclaratorName(nameChild);
            const parts = node.text.split("::");
            const last = parts[parts.length - 1];
            return last ? stripSymbolDecorators(last) : undefined;
        }
        case "generic_type": {
            const typeChild = node.childForFieldName("type");
            return extractDeclaratorName(
                typeChild ?? node.namedChildren[0] ?? null,
            );
        }
        case "pointer_type":
        case "reference_type":
        case "pointer_declarator":
        case "reference_declarator":
        case "function_declarator":
        case "array_declarator":
        case "parenthesized_declarator":
        case "init_declarator": {
            const inner =
                node.childForFieldName("declarator") ??
                node.childForFieldName("type") ??
                node.namedChildren[0] ??
                null;
            return extractDeclaratorName(inner);
        }
        default: {
            const byName = node.childForFieldName("name");
            if (byName) return extractDeclaratorName(byName);
            const byDecl = node.childForFieldName("declarator");
            if (byDecl) return extractDeclaratorName(byDecl);
            return stripSymbolDecorators(node.text);
        }
    }
}

/**
 * Declaration node types whose `name` field directly identifies a symbol across
 * the bundled Tree-sitter grammars.
 */
const NAMED_DECLARATION_TYPES = new Set([
    // JS / TS / TSX
    "function_declaration",
    "generator_function_declaration",
    "class_declaration",
    "abstract_class_declaration",
    "interface_declaration",
    "type_alias_declaration",
    "enum_declaration",
    "method_definition",
    "method_signature",
    "abstract_method_signature",
    "public_field_definition",
    "field_definition",
    "property_signature",
    "internal_module",
    "module",
    "variable_declarator",
    "enum_assignment",
    // Python
    "function_definition",
    "class_definition",
    // Rust
    "function_item",
    "function_signature_item",
    "struct_item",
    "enum_item",
    "enum_variant",
    "trait_item",
    "mod_item",
    "type_item",
    "const_item",
    "static_item",
    "macro_definition",
    "field_declaration",
    // Go
    "method_declaration",
    "type_spec",
    "const_spec",
    "var_spec",
    "method_elem",
    // Java / C#
    "record_declaration",
    "struct_declaration",
    "namespace_declaration",
    "file_scoped_namespace_declaration",
    "constructor_declaration",
    "property_declaration",
    "delegate_declaration",
    "annotation_type_declaration",
    // C / C++
    "class_specifier",
    "struct_specifier",
    "enum_specifier",
    "namespace_definition",
    "alias_declaration",
    // Ruby
    "class",
    "method",
    "singleton_method",
    // PHP
    "trait_declaration",
    "const_element",
    // PowerShell
    "function_statement",
    "class_statement",
    "enum_statement",
    // Bash
    "variable_assignment",
    // CSS
    "keyframes_statement",
]);

function extractGoReceiverType(node: TreeSitterNode): string | undefined {
    const receiver = node.childForFieldName("receiver");
    if (!receiver) return undefined;
    for (const child of receiver.namedChildren) {
        const typeNode = child.childForFieldName("type");
        if (typeNode) {
            return extractDeclaratorName(typeNode);
        }
    }
    return undefined;
}

function extractDeclarationName(
    node: TreeSitterNode,
    parentType: string | undefined,
): string | undefined {
    const type = node.type;

    // Export re-exports in JS/TS: `export { foo as bar }`
    if (type === "export_specifier") {
        const alias = node.childForFieldName("alias");
        const name = node.childForFieldName("name");
        return extractDeclaratorName(alias ?? name);
    }

    // Object literal properties in JS/TS: `{ foo: () => {} }`
    if (type === "pair") {
        const key = node.childForFieldName("key");
        return key ? stripSymbolDecorators(key.text) : undefined;
    }

    // TypeScript/JavaScript enum members without assignment: `enum Foo { Bar }`
    if (type === "property_identifier" && parentType === "enum_body") {
        return stripSymbolDecorators(node.text);
    }

    // Rust `impl Foo { ... }` and `impl Trait for Foo { ... }`
    if (type === "impl_item") {
        const targetType = node.childForFieldName("type");
        return extractDeclaratorName(targetType);
    }

    // C/C++ function_definition has `declarator`, Python/Bash have `name`
    if (type === "function_definition") {
        const nameNode = node.childForFieldName("name");
        if (nameNode) return extractDeclaratorName(nameNode);
        const declNode = node.childForFieldName("declarator");
        if (declNode) return extractDeclaratorName(declNode);
        return undefined;
    }

    // C/C++ typedef
    if (type === "type_definition") {
        const declNode = node.childForFieldName("declarator");
        return extractDeclaratorName(declNode);
    }

    // Python / Ruby top-level or class-level constant/variable assignment
    if (
        type === "assignment" &&
        (parentType === "expression_statement" ||
            parentType === "module" ||
            parentType === "program" ||
            parentType === "body_statement")
    ) {
        const left = node.childForFieldName("left");
        if (left && (left.type === "identifier" || left.type === "constant")) {
            return stripSymbolDecorators(left.text);
        }
        return undefined;
    }

    // INI sections and settings
    if (type === "section") {
        const secName = node.namedChildren.find(
            (c) => c.type === "section_name",
        );
        return secName ? stripSymbolDecorators(secName.text) : undefined;
    }
    if (type === "setting") {
        const key = node.namedChildren.find((c) => c.type === "setting_name");
        return key ? stripSymbolDecorators(key.text) : undefined;
    }

    // CSS rule selectors & custom properties
    if (type === "rule_set") {
        const selectors = node.namedChildren.find(
            (c) => c.type === "selectors",
        );
        return selectors ? selectors.text.trim() : undefined;
    }
    if (type === "declaration") {
        const prop = node.namedChildren.find((c) => c.type === "property_name");
        if (prop && prop.text.startsWith("--")) {
            return prop.text.trim();
        }
        return undefined;
    }

    if (!NAMED_DECLARATION_TYPES.has(type)) {
        return undefined;
    }

    // Skip destructuring patterns in JS/TS `variable_declarator` (e.g. `const { a, b } = x`)
    if (type === "variable_declarator") {
        const nameNode = node.childForFieldName("name");
        if (
            !nameNode ||
            (nameNode.type !== "identifier" &&
                nameNode.type !== "property_identifier")
        ) {
            return undefined;
        }
        return stripSymbolDecorators(nameNode.text);
    }

    // Java/C# `field_declaration` wraps a `variable_declarator`; let the child handle it
    if (type === "field_declaration") {
        const nameNode = node.childForFieldName("name");
        if (nameNode) return extractDeclaratorName(nameNode);
        return undefined;
    }

    const nameNode = node.childForFieldName("name");
    if (nameNode) {
        return extractDeclaratorName(nameNode);
    }

    return undefined;
}

function collectSymbols(
    node: TreeSitterNode,
    parentList: AstSymbolNode[],
    parentType: string | undefined,
): void {
    const startLine = node.startPosition.row + 1;
    const endLine = node.endPosition.row + 1;

    // Go methods with receivers: `func (r *Server) Start()`
    // Emit both top-level `Start` and synthetic `Server > Start` so both
    // `symbol="Start"` and `symbol="Server > Start"` resolve cleanly.
    if (node.type === "method_declaration") {
        const receiverType = extractGoReceiverType(node);
        const methodName = extractDeclaratorName(
            node.childForFieldName("name"),
        );
        if (receiverType && methodName) {
            const methodNode: AstSymbolNode = {
                name: methodName,
                startLine,
                endLine,
                children: [],
            };
            for (const child of node.namedChildren) {
                collectSymbols(child, methodNode.children, node.type);
            }
            parentList.push(methodNode);
            parentList.push({
                name: receiverType,
                startLine,
                endLine,
                children: [methodNode],
            });
            return;
        }
    }

    const symbolName = extractDeclarationName(node, parentType);
    if (symbolName) {
        const sym: AstSymbolNode = {
            name: symbolName,
            startLine,
            endLine,
            children: [],
        };
        parentList.push(sym);
        for (const child of node.namedChildren) {
            collectSymbols(child, sym.children, node.type);
        }
        return;
    }

    for (const child of node.namedChildren) {
        collectSymbols(child, parentList, node.type);
    }
}

function symbolMatchesSegment(nodeName: string, segment: string): boolean {
    const normalizedNode = stripSymbolDecorators(nodeName);
    const normalizedSeg = stripSymbolDecorators(segment);
    if (!normalizedSeg) return false;
    return normalizedNode === normalizedSeg;
}

function overlapsLineRange(
    node: AstSymbolNode,
    lineRange: { readonly start: number; readonly end: number } | undefined,
): boolean {
    if (!lineRange) return true;
    return node.startLine <= lineRange.end && node.endLine >= lineRange.start;
}

function matchBreadcrumbInTree(
    nodes: readonly AstSymbolNode[],
    segments: readonly string[],
    segmentIndex: number,
    lineRange: { readonly start: number; readonly end: number } | undefined,
): boolean {
    const target = segments[segmentIndex];
    if (!target) return true;
    const isLeaf = segmentIndex === segments.length - 1;

    for (const node of nodes) {
        if (symbolMatchesSegment(node.name, target)) {
            if (isLeaf) {
                if (overlapsLineRange(node, lineRange)) {
                    return true;
                }
            } else if (
                matchBreadcrumbInTree(
                    node.children,
                    segments,
                    segmentIndex + 1,
                    lineRange,
                )
            ) {
                return true;
            }
        }
        // Also allow matching the current segment deeper in the tree
        // (e.g. `Outer > Inner > method` cited as `Inner > method` or `Outer > method`).
        if (
            matchBreadcrumbInTree(
                node.children,
                segments,
                segmentIndex,
                lineRange,
            )
        ) {
            return true;
        }
    }

    return false;
}

/**
 * Create a synchronous `CodeCiteSymbolVerifier` backed by Tree-sitter WASM
 * grammars for multi-language AST symbol verification.
 *
 * Preloads only the WASM grammars needed for `options.extensions` (or all
 * bundled/custom extensions when omitted) so `validateCodeCitations` can run
 * synchronously with full AST declaration and `Parent > Child` scope checking.
 * Returns `undefined` for file extensions without a loaded grammar so
 * `validateCodeCitations` falls back to its built-in lexical check.
 */
export async function createTreeSitterSymbolVerifier(
    options: TreeSitterSymbolVerifierOptions = {},
): Promise<CodeCiteSymbolVerifier> {
    const customExtSet = new Set(
        Object.keys(options.grammars ?? {}).map(normalizeExt),
    );
    const extSet = options.extensions
        ? new Set(options.extensions.map(normalizeExt))
        : new Set([
              ...Object.keys(BUNDLED_TREESITTER_GRAMMARS),
              ...customExtSet,
          ]);

    const hasSupportedExt = Array.from(extSet).some(
        (ext) => ext in BUNDLED_TREESITTER_GRAMMARS || customExtSet.has(ext),
    );
    if (!hasSupportedExt) {
        return () => undefined;
    }

    const { ts, wasmDir } = await getTreeSitterRuntime();

    const loadedByWasmPath = new Map<string, TreeSitterLanguage>();
    const pathsToLoad = new Set<string>();

    for (const ext of extSet) {
        const wasmPath = resolveGrammarPath(
            `file${ext}`,
            wasmDir,
            options.grammars,
        );
        if (wasmPath) {
            pathsToLoad.add(wasmPath);
        }
    }

    await Promise.all(
        Array.from(pathsToLoad, async (wasmPath) => {
            const lang = await loadLanguage(wasmPath);
            loadedByWasmPath.set(wasmPath, lang);
        }),
    );

    return (ctx: CodeCiteSymbolContext): boolean | undefined => {
        const wasmPath = resolveGrammarPath(
            ctx.canonicalPath,
            wasmDir,
            options.grammars,
        );
        if (!wasmPath) return undefined;

        const lang = loadedByWasmPath.get(wasmPath);
        if (!lang) return undefined;

        const symbols = parseSymbolsCached(
            ts,
            wasmPath,
            lang,
            ctx.canonicalPath,
            ctx.content,
        );
        if (!symbols) return undefined;

        return matchBreadcrumbInTree(symbols, ctx.segments, 0, ctx.lineRange);
    };
}

/**
 * Convenience helper to extract the AST symbol tree for a single source file.
 * Returns `undefined` when no Tree-sitter grammar is registered for the file's
 * extension.
 */
export async function extractTreeSitterSymbols(
    filePath: string,
    content: string,
    options: Pick<TreeSitterSymbolVerifierOptions, "grammars"> = {},
): Promise<readonly AstSymbolNode[] | undefined> {
    const { ts, wasmDir } = await getTreeSitterRuntime();
    const wasmPath = resolveGrammarPath(filePath, wasmDir, options.grammars);
    if (!wasmPath) return undefined;

    const lang = await loadLanguage(wasmPath);
    return parseSymbolsCached(ts, wasmPath, lang, filePath, content);
}
