import { z } from "zod";

import {
    DocsSourceError,
    type DocsFrontmatter,
    type MetaJson,
} from "./types.js";

export const metaJsonSchema = z
    .object({
        title: z.string().optional(),
        description: z.string().optional(),
        icon: z.string().optional(),
        root: z.boolean().optional(),
        defaultOpen: z.boolean().optional(),
        collapsible: z.boolean().optional(),
        index: z.boolean().optional(),
        pages: z.array(z.string()).optional(),
    })
    .strict();

export const frontmatterSchema = z
    .object({
        title: z.string().min(1).optional(),
        description: z.string().optional(),
        icon: z.string().optional(),
        full: z.boolean().optional(),
        lastModified: z.string().optional(),
        editUrl: z.union([z.string(), z.literal(false)]).optional(),
        readingTime: z
            .union([z.number().nonnegative(), z.literal(false)])
            .optional(),
        ogImage: z.union([z.string(), z.literal(false)]).optional(),
    })
    .catchall(z.unknown());

function formatZodIssues(error: z.ZodError): string {
    return error.issues
        .map((issue) => {
            const path =
                issue.path.length > 0 ? issue.path.join(".") : "<root>";
            return `${path}: ${issue.message}`;
        })
        .join("; ");
}

export function parseMetaJson(input: unknown, filePath: string): MetaJson {
    let raw: unknown = input;
    if (typeof input === "string") {
        try {
            raw = JSON.parse(input);
        } catch (err) {
            const detail = err instanceof Error ? err.message : String(err);
            throw new DocsSourceError(
                "INVALID_META_JSON",
                `Malformed JSON in meta.json: ${detail}`,
                filePath,
            );
        }
    }

    const result = metaJsonSchema.safeParse(raw);
    if (!result.success) {
        throw new DocsSourceError(
            "INVALID_META_JSON",
            `Invalid meta.json schema: ${formatZodIssues(result.error)}`,
            filePath,
        );
    }
    return result.data;
}

export function humanizeSlug(slug: string): string {
    const cleaned = slug
        .replace(/\.(mdx?|md)$/i, "")
        .replace(/^index$/i, "Home")
        .replace(/[-_]+/g, " ")
        .trim();
    if (!cleaned) return "Untitled";
    return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function parseFrontmatter(
    input: unknown,
    filePath: string,
    fallbackSlug: string,
): DocsFrontmatter {
    const result = frontmatterSchema.safeParse(input ?? {});
    if (!result.success) {
        throw new DocsSourceError(
            "INVALID_FRONTMATTER",
            `Invalid frontmatter: ${formatZodIssues(result.error)}`,
            filePath,
        );
    }
    const { title, ...rest } = result.data;
    return {
        ...rest,
        title: title ?? humanizeSlug(fallbackSlug),
    };
}
