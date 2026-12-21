import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { TypeTableProperty } from "@pureform-docs/core";
import {
    isClassDeclaration,
    isInterfaceDeclaration,
    isTypeAliasDeclaration,
    type SourceFile,
} from "typescript/ast";
import {
    API,
    JsxEmit,
    ModuleKind,
    ModuleResolutionKind,
    SymbolFlags,
    TypeFormatFlags,
    type Checker,
    type Program,
    type RawCompilerOptions,
    type Type,
} from "typescript/sync";

export type { TypeTableProperty };

export interface ExtractTypeTableOptions {
    /**
     * Include properties tagged with `@internal` in JSDoc.
     * @default false
     */
    readonly includeInternal?: boolean | undefined;
}

export interface ExtractTypeTableFileOptions extends ExtractTypeTableOptions {
    /** Absolute or workspace-relative path to the `.ts` / `.tsx` file. */
    readonly path: string;
    /** Exported (or top-level) interface, type alias, or class name. */
    readonly name: string;
    /** Optional path to a `tsconfig.json` used to resolve aliases and imports. */
    readonly tsconfigPath?: string | undefined;
}

export interface TypeTableGenerator {
    generate(
        options: ExtractTypeTableFileOptions,
    ): readonly TypeTableProperty[];
    generateFromSource(
        source: string,
        name: string,
        options?: ExtractTypeTableOptions,
    ): readonly TypeTableProperty[];
    clearCache(): void;
    dispose(): void;
}

const DEFAULT_COMPILER_OPTIONS: RawCompilerOptions = {
    module: ModuleKind.ESNext,
    moduleResolution: ModuleResolutionKind.Bundler,
    jsx: JsxEmit.Preserve,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
};

function stripTrailingUndefined(typeStr: string, optional: boolean): string {
    if (!optional) return typeStr;
    return typeStr.replace(/\s*\|\s*undefined$/, "").trim();
}

function findNamedDeclarationType(
    checker: Checker,
    sourceFile: SourceFile,
    name: string,
): Type | undefined {
    const fileSymbol = checker.getSymbolAtLocation(sourceFile);
    if (fileSymbol) {
        const exports = checker.getExportsOfModule(fileSymbol);
        const exported = exports.find((sym) => sym.name === name);
        if (exported) {
            const target =
                exported.flags & SymbolFlags.Alias
                    ? checker.getAliasedSymbol(exported)
                    : exported;
            return checker.getDeclaredTypeOfSymbol(target);
        }
    }

    for (const stmt of sourceFile.statements) {
        if (
            (isInterfaceDeclaration(stmt) ||
                isTypeAliasDeclaration(stmt) ||
                isClassDeclaration(stmt)) &&
            stmt.name?.text === name
        ) {
            return checker.getTypeAtLocation(stmt);
        }
    }
    return undefined;
}

function extractPropertiesFromType(
    checker: Checker,
    type: Type,
    options?: ExtractTypeTableOptions,
): readonly TypeTableProperty[] {
    const includeInternal = options?.includeInternal ?? false;
    const properties: TypeTableProperty[] = [];

    for (const symbol of checker.getPropertiesOfType(type)) {
        const tags = checker.getJsDocTagsOfSymbol(symbol);
        if (!includeInternal && tags.some((tag) => tag.name === "internal")) {
            continue;
        }

        const propType = checker.getTypeOfSymbol(symbol);
        const optional = (symbol.flags & SymbolFlags.Optional) !== 0;
        const rawType = checker.typeToString(
            propType,
            undefined,
            TypeFormatFlags.NoTruncation,
        );
        const formattedType = stripTrailingUndefined(rawType, optional);

        const description = checker
            .getDocumentationCommentOfSymbol(symbol)
            .trim();

        const defaultTag = tags.find(
            (tag) => tag.name === "default" || tag.name === "defaultValue",
        );
        const defaultValue = defaultTag?.text?.trim();

        const deprecatedTag = tags.find((tag) => tag.name === "deprecated");
        let deprecated: string | boolean | undefined;
        if (deprecatedTag) {
            const note = deprecatedTag.text?.trim() ?? "";
            deprecated = note.length > 0 ? note : true;
        }

        properties.push({
            name: symbol.name,
            type: formattedType,
            required: !optional,
            ...(defaultValue && defaultValue.length > 0
                ? { defaultValue }
                : {}),
            ...(description.length > 0 ? { description } : {}),
            ...(deprecated !== undefined ? { deprecated } : {}),
        });
    }

    return properties;
}

function createProgramForFile(
    api: API,
    filePath: string,
    tsconfigPath?: string,
): Program {
    const resolvedFile = path.resolve(filePath);
    if (tsconfigPath) {
        const resolvedConfig = path.resolve(tsconfigPath);
        const parsed = api.parseConfigFile(resolvedConfig);
        const rootNames = parsed.fileNames.some(
            (file) => path.resolve(file) === resolvedFile,
        )
            ? [...parsed.fileNames]
            : [...parsed.fileNames, resolvedFile];
        return api.createProgram(rootNames, {
            ...parsed.options,
            noEmit: true,
        });
    }

    return api.createProgram([resolvedFile], DEFAULT_COMPILER_OPTIONS);
}

/**
 * Create a cached TypeScript 7 (`typescript/sync`) generator for extracting prop tables
 * across a docs build without spawning a new compiler session per call.
 */
export function createTypeTableGenerator(defaults?: {
    readonly tsconfigPath?: string | undefined;
}): TypeTableGenerator {
    let api: API | undefined;
    const programCache = new Map<string, Program>();

    const getApi = (): API => {
        if (!api) {
            api = new API();
        }
        return api;
    };

    return {
        generate(options) {
            const resolvedFile = path.resolve(options.path);
            const tsconfigPath = options.tsconfigPath ?? defaults?.tsconfigPath;
            const cacheKey = tsconfigPath
                ? `tsconfig:${path.resolve(tsconfigPath)}`
                : `file:${resolvedFile}`;

            const activeApi = getApi();
            let program = programCache.get(cacheKey);
            if (!program || !program.getSourceFile(resolvedFile)) {
                program = createProgramForFile(
                    activeApi,
                    resolvedFile,
                    tsconfigPath,
                );
                programCache.set(cacheKey, program);
            }

            const sourceFile = program.getSourceFile(resolvedFile);
            if (!sourceFile) {
                throw new Error(
                    `[@pureform-docs/typescript] Could not load source file "${resolvedFile}".`,
                );
            }

            const checker = program.getProject().checker;
            const targetType = findNamedDeclarationType(
                checker,
                sourceFile,
                options.name,
            );
            if (!targetType) {
                throw new Error(
                    `[@pureform-docs/typescript] Could not find type "${options.name}" in "${resolvedFile}".`,
                );
            }

            return extractPropertiesFromType(checker, targetType, options);
        },

        generateFromSource(source, name, options) {
            const dir = mkdtempSync(path.join(tmpdir(), "pf-docs-ts-src-"));
            const virtualFile = path.join(dir, "virtual.tsx");
            try {
                writeFileSync(virtualFile, source, "utf8");
                const program = getApi().createProgram(
                    [virtualFile],
                    DEFAULT_COMPILER_OPTIONS,
                );
                const sourceFile = program.getSourceFile(virtualFile);
                if (!sourceFile) {
                    return [];
                }
                const checker = program.getProject().checker;
                const targetType = findNamedDeclarationType(
                    checker,
                    sourceFile,
                    name,
                );
                if (!targetType) {
                    throw new Error(
                        `[@pureform-docs/typescript] Could not find type "${name}" in source.`,
                    );
                }
                return extractPropertiesFromType(checker, targetType, options);
            } finally {
                rmSync(dir, { recursive: true, force: true });
            }
        },

        clearCache() {
            programCache.clear();
        },

        dispose() {
            programCache.clear();
            api?.close();
            api = undefined;
        },
    };
}

const defaultGenerator = createTypeTableGenerator();

/**
 * Extract `TypeTableProperty[]` directly from an in-memory TypeScript source string.
 */
export function extractTypeTableFromSource(
    source: string,
    name: string,
    options?: ExtractTypeTableOptions,
): readonly TypeTableProperty[] {
    return defaultGenerator.generateFromSource(source, name, options);
}

/**
 * Extract `TypeTableProperty[]` for a named exported interface or type alias in a file.
 */
export function extractTypeTable(
    options: ExtractTypeTableFileOptions,
): readonly TypeTableProperty[] {
    return defaultGenerator.generate(options);
}
