import { validateCodeCitations } from "@pureform-docs/core";
import { describe, expect, it } from "vitest";

import {
    clearTreeSitterSymbolCache,
    createTreeSitterSymbolVerifier,
    extractTreeSitterSymbols,
} from "./code-cite-treesitter.js";

describe("createTreeSitterSymbolVerifier (multi-language AST)", () => {
    it("validates TypeScript declarations, nested class methods, and rejects comments/imports/wrong nesting", async () => {
        const tsSource = [
            `import { GhostSymbol } from "./other";`,
            `// MentionedOnlyInComment`,
            `export interface Config {`,
            `    enabled: boolean;`,
            `}`,
            `export class AuthService {`,
            `    login(user: string) {`,
            `        return user;`,
            `    }`,
            `}`,
            `export class BillingService {`,
            `    charge() {}`,
            `}`,
            `export const helperFn = () => true;`,
        ].join("\n");

        const verifySymbol = await createTreeSitterSymbolVerifier({
            extensions: [".ts"],
        });

        // Valid declarations and nested breadcrumbs
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["Config", "enabled"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["AuthService", "login"],
                lineRange: { start: 6, end: 9 },
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["helperFn"],
            }),
        ).toBe(true);

        // Rejects symbols only present in imports or comments (beats lexical!)
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["GhostSymbol"],
            }),
        ).toBe(false);
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["MentionedOnlyInComment"],
            }),
        ).toBe(false);

        // Rejects wrong Parent > Child nesting (beats lexical!)
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["BillingService", "login"],
            }),
        ).toBe(false);

        // Rejects symbol outside the cited line range
        expect(
            verifySymbol({
                canonicalPath: "src/auth.ts",
                content: tsSource,
                segments: ["AuthService", "login"],
                lineRange: { start: 1, end: 5 },
            }),
        ).toBe(false);
    });

    it("validates Python classes, methods, and functions", async () => {
        const pySource = [
            `# FakeFunc only in comment`,
            `class Worker:`,
            `    def run(self):`,
            `        return 42`,
            ``,
            `def top_level():`,
            `    pass`,
        ].join("\n");

        const verifySymbol = await createTreeSitterSymbolVerifier({
            extensions: [".py"],
        });

        expect(
            verifySymbol({
                canonicalPath: "app/worker.py",
                content: pySource,
                segments: ["Worker", "run"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "app/worker.py",
                content: pySource,
                segments: ["top_level"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "app/worker.py",
                content: pySource,
                segments: ["FakeFunc"],
            }),
        ).toBe(false);
    });

    it("validates Rust structs, impl blocks, traits, and functions", async () => {
        const rsSource = [
            `// NotDeclared`,
            `pub struct Engine {`,
            `    pub port: u16,`,
            `}`,
            `impl Engine {`,
            `    pub fn start(&self) {}`,
            `}`,
            `pub fn boot() {}`,
        ].join("\n");

        const verifySymbol = await createTreeSitterSymbolVerifier({
            extensions: [".rs"],
        });

        expect(
            verifySymbol({
                canonicalPath: "src/engine.rs",
                content: rsSource,
                segments: ["Engine", "start"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "src/engine.rs",
                content: rsSource,
                segments: ["Engine", "port"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "src/engine.rs",
                content: rsSource,
                segments: ["boot"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "src/engine.rs",
                content: rsSource,
                segments: ["NotDeclared"],
            }),
        ).toBe(false);
    });

    it("validates Go functions, types, and receiver methods (Server > Start)", async () => {
        const goSource = [
            `package server`,
            ``,
            `type Server struct {`,
            `    Addr string`,
            `}`,
            ``,
            `func (s *Server) Start() error {`,
            `    return nil`,
            `}`,
            ``,
            `func NewServer() *Server {`,
            `    return &Server{}`,
            `}`,
        ].join("\n");

        const verifySymbol = await createTreeSitterSymbolVerifier({
            extensions: [".go"],
        });

        expect(
            verifySymbol({
                canonicalPath: "pkg/server.go",
                content: goSource,
                segments: ["Server", "Start"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "pkg/server.go",
                content: goSource,
                segments: ["NewServer"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "pkg/server.go",
                content: goSource,
                segments: ["OtherType", "Start"],
            }),
        ).toBe(false);
    });

    it("validates Java and C++ classes and methods", async () => {
        const javaSource = [
            `public class Greeter {`,
            `    public String hello() { return "hi"; }`,
            `}`,
        ].join("\n");

        const cppSource = [
            `namespace core {`,
            `class Router {`,
            `public:`,
            `    void dispatch() {}`,
            `};`,
            `}`,
        ].join("\n");

        const verifySymbol = await createTreeSitterSymbolVerifier({
            extensions: [".java", ".cpp"],
        });

        expect(
            verifySymbol({
                canonicalPath: "src/Greeter.java",
                content: javaSource,
                segments: ["Greeter", "hello"],
            }),
        ).toBe(true);
        expect(
            verifySymbol({
                canonicalPath: "src/router.cpp",
                content: cppSource,
                segments: ["core", "Router", "dispatch"],
            }),
        ).toBe(true);
    });

    it("returns undefined for unsupported extensions so validateCodeCitations falls back to lexical", async () => {
        const verifySymbol = await createTreeSitterSymbolVerifier({
            extensions: [".ts", ".yaml"],
        });

        const yamlContent = "service:\n  port: 8080\n";
        expect(
            verifySymbol({
                canonicalPath: "config/app.yaml",
                content: yamlContent,
                segments: ["port"],
            }),
        ).toBeUndefined();

        const issues = validateCodeCitations(
            [
                {
                    filePath: "guide.mdx",
                    rawSource: `<CodeCite path="config/app.yaml" symbol="port" />`,
                },
            ],
            {
                readFile: (p) =>
                    p === "config/app.yaml" ? yamlContent : undefined,
                verifySymbol,
            },
        );
        expect(issues).toEqual([]);
    });

    it("extractTreeSitterSymbols returns hierarchical symbols with 1-based lines", async () => {
        const symbols = await extractTreeSitterSymbols(
            "src/demo.ts",
            "export class Box {\n  open() {}\n}\n",
        );
        expect(symbols).toBeDefined();
        expect(symbols?.[0]?.name).toBe("Box");
        expect(symbols?.[0]?.startLine).toBe(1);
        expect(symbols?.[0]?.children[0]?.name).toBe("open");
        expect(symbols?.[0]?.children[0]?.startLine).toBe(2);
    });

    it("lazily caches parsed AST symbols and invalidates on same-length content edits", async () => {
        clearTreeSitterSymbolCache();
        const v1 = "export function aaa() {}\n";
        const v2 = "export function bbb() {}\n";

        const first = await extractTreeSitterSymbols("src/cache-test.ts", v1);
        const second = await extractTreeSitterSymbols("src/cache-test.ts", v1);
        expect(second).toBe(first);

        const updated = await extractTreeSitterSymbols("src/cache-test.ts", v2);
        expect(updated).not.toBe(first);
        expect(updated?.[0]?.name).toBe("bbb");
    });
});
