import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
    createTypeTableGenerator,
    extractTypeTable,
    extractTypeTableFromSource,
} from "./index.js";

describe("@pureform-docs/typescript", () => {
    it("extracts interface properties, JSDoc descriptions, defaults, and deprecations", () => {
        const source = `
            export interface ButtonProps {
                /** Visual style variant. @default "filled" */
                variant?: "filled" | "outlined" | "text";
                /** Accessible button label. */
                label: string;
                /** Disables pointer and keyboard interaction. @defaultValue false */
                disabled?: boolean;
                /**
                 * Legacy size prop.
                 * @deprecated Use density instead.
                 */
                legacySize?: "sm" | "lg";
                /** @internal */
                _secret?: string;
            }
        `;

        const props = extractTypeTableFromSource(source, "ButtonProps");
        expect(props).toEqual([
            {
                name: "variant",
                type: '"filled" | "outlined" | "text"',
                required: false,
                defaultValue: '"filled"',
                description: "Visual style variant.",
            },
            {
                name: "label",
                type: "string",
                required: true,
                description: "Accessible button label.",
            },
            {
                name: "disabled",
                type: "boolean",
                required: false,
                defaultValue: "false",
                description: "Disables pointer and keyboard interaction.",
            },
            {
                name: "legacySize",
                type: '"lg" | "sm"',
                required: false,
                description: "Legacy size prop.",
                deprecated: "Use density instead.",
            },
        ]);

        const withInternal = extractTypeTableFromSource(source, "ButtonProps", {
            includeInternal: true,
        });
        expect(withInternal.map((p) => p.name)).toContain("_secret");
    });

    it("extracts intersection and utility type aliases", () => {
        const source = `
            interface BaseProps {
                /** Unique identifier. */
                id: string;
                hidden?: boolean;
            }
            export type CardProps = Omit<BaseProps, "hidden"> & {
                /** Card title text. */
                title: string;
                /** @deprecated */
                flat?: boolean;
            };
        `;

        const props = extractTypeTableFromSource(source, "CardProps");
        expect(props).toEqual([
            {
                name: "id",
                type: "string",
                required: true,
                description: "Unique identifier.",
            },
            {
                name: "title",
                type: "string",
                required: true,
                description: "Card title text.",
            },
            {
                name: "flat",
                type: "boolean",
                required: false,
                deprecated: true,
            },
        ]);
    });

    it("extracts types from files on disk and caches programs in createTypeTableGenerator", () => {
        const dir = mkdtempSync(path.join(tmpdir(), "pf-docs-ts-"));
        try {
            const file = path.join(dir, "Props.ts");
            writeFileSync(
                file,
                `
                export interface DocsBannerProps {
                    /** Banner headline. */
                    message: string;
                    /** @default true */
                    dismissible?: boolean;
                }
                `,
                "utf8",
            );

            const generator = createTypeTableGenerator();
            const first = generator.generate({
                path: file,
                name: "DocsBannerProps",
            });
            const second = extractTypeTable({
                path: file,
                name: "DocsBannerProps",
            });

            expect(first).toEqual([
                {
                    name: "message",
                    type: "string",
                    required: true,
                    description: "Banner headline.",
                },
                {
                    name: "dismissible",
                    type: "boolean",
                    required: false,
                    defaultValue: "true",
                },
            ]);
            expect(second).toEqual(first);
            generator.clearCache();
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it("throws a clear error when the requested type name does not exist", () => {
        expect(() =>
            extractTypeTableFromSource(
                "export interface Foo { a: string }",
                "MissingType",
            ),
        ).toThrow(/Could not find type "MissingType"/);
    });
});
