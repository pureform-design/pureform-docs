import type { SearchDocument } from "../types.js";

export interface SearchChunk {
    readonly id: string;
    readonly docId: string;
    readonly url: string;
    readonly title: string;
    readonly headingId?: string | undefined;
    readonly heading?: string | undefined;
    readonly content: string;
    readonly locale?: string | undefined;
    readonly tag?: string | undefined;
}

export interface ChunkSearchDocumentOptions {
    /** Maximum characters per chunk (defaults to `800`). */
    readonly maxChars?: number | undefined;
    /** Character overlap between consecutive window chunks (defaults to `120`). */
    readonly overlapChars?: number | undefined;
    /** Minimum characters for a standalone chunk before merging (defaults to `80`). */
    readonly minChars?: number | undefined;
}

const DEFAULT_MAX_CHARS = 800;
const DEFAULT_OVERLAP_CHARS = 120;
const DEFAULT_MIN_CHARS = 80;

/**
 * Deterministic 64-bit FNV-1a hex hash for chunk cache keys.
 * Works identically in Node, Bun, edge runtimes, and browsers with zero dependencies.
 */
export function hashChunkText(text: string): string {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        h1 ^= code;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= code + i;
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return (
        (h1 >>> 0).toString(16).padStart(8, "0") +
        (h2 >>> 0).toString(16).padStart(8, "0")
    );
}

function splitIntoWindows(
    text: string,
    maxChars: number,
    overlapChars: number,
): string[] {
    const trimmed = text.trim();
    if (!trimmed) return [];
    if (trimmed.length <= maxChars) return [trimmed];

    const effectiveOverlap = Math.min(overlapChars, Math.floor(maxChars / 2));
    const chunks: string[] = [];
    let start = 0;

    while (start < trimmed.length) {
        let end = Math.min(trimmed.length, start + maxChars);
        if (end < trimmed.length) {
            const boundary = trimmed.lastIndexOf(" ", end);
            if (boundary > start + Math.floor(maxChars * 0.5)) {
                end = boundary;
            }
        }
        const slice = trimmed.slice(start, end).trim();
        if (slice) chunks.push(slice);
        if (end >= trimmed.length) break;
        start = Math.max(start + 1, end - effectiveOverlap);
    }

    return chunks;
}

/**
 * Split a `SearchDocument` into heading-aware chunks suitable for semantic embedding.
 * Matches headings against document text when possible so hits can deep-link to `#headingId`.
 */
export function chunkSearchDocument(
    doc: SearchDocument,
    options: ChunkSearchDocumentOptions = {},
): readonly SearchChunk[] {
    const maxChars = Math.max(100, options.maxChars ?? DEFAULT_MAX_CHARS);
    const overlapChars = Math.max(
        0,
        options.overlapChars ?? DEFAULT_OVERLAP_CHARS,
    );
    const minChars = Math.max(0, options.minChars ?? DEFAULT_MIN_CHARS);

    const baseFields = {
        docId: doc.id,
        title: doc.title,
        ...(doc.locale !== undefined ? { locale: doc.locale } : {}),
        ...(doc.tag !== undefined ? { tag: doc.tag } : {}),
    };

    const body = doc.content.trim();
    const leadParts = [doc.title, doc.description?.trim() ?? ""].filter(
        Boolean,
    );
    const leadText = leadParts.join(" — ");

    if (!body) {
        if (!leadText) return [];
        return [
            {
                ...baseFields,
                id: `${doc.id}::0`,
                url: doc.url,
                content: leadText,
            },
        ];
    }

    // Locate headings in order within the flattened content so we can segment by section.
    const sections: {
        readonly headingId?: string | undefined;
        readonly heading?: string | undefined;
        readonly text: string;
    }[] = [];

    if (doc.headings.length > 0) {
        const lowerBody = body.toLowerCase();
        const anchors: {
            readonly index: number;
            readonly id: string;
            readonly content: string;
        }[] = [];
        let cursor = 0;

        for (const h of doc.headings) {
            const needle = h.content.trim().toLowerCase();
            if (!needle) continue;
            const found = lowerBody.indexOf(needle, cursor);
            if (found !== -1) {
                anchors.push({ index: found, id: h.id, content: h.content });
                cursor = found + needle.length;
            }
        }

        if (anchors.length > 0) {
            const first = anchors[0]!;
            const preamble = body.slice(0, first.index).trim();
            if (preamble.length >= minChars || doc.description) {
                const text = [leadText, preamble]
                    .filter(Boolean)
                    .join("\n")
                    .trim();
                if (text) {
                    sections.push({ text });
                }
            }

            for (let i = 0; i < anchors.length; i++) {
                const anchor = anchors[i]!;
                const next = anchors[i + 1];
                const slice = body
                    .slice(anchor.index, next ? next.index : body.length)
                    .trim();
                if (!slice) continue;
                sections.push({
                    headingId: anchor.id,
                    heading: anchor.content,
                    text: `${doc.title} > ${anchor.content}\n${slice}`,
                });
            }
        }
    }

    if (sections.length === 0) {
        const combined = [leadText, body].filter(Boolean).join("\n").trim();
        sections.push({ text: combined });
    }

    const result: SearchChunk[] = [];
    let chunkIndex = 0;

    for (const section of sections) {
        const windows = splitIntoWindows(section.text, maxChars, overlapChars);
        for (const windowText of windows) {
            const url = section.headingId
                ? `${doc.url}#${section.headingId}`
                : doc.url;
            result.push({
                ...baseFields,
                id: section.headingId
                    ? `${doc.id}#${section.headingId}::${chunkIndex}`
                    : `${doc.id}::${chunkIndex}`,
                url,
                ...(section.headingId !== undefined
                    ? { headingId: section.headingId }
                    : {}),
                ...(section.heading !== undefined
                    ? { heading: section.heading }
                    : {}),
                content: windowText,
            });
            chunkIndex++;
        }
    }

    return result;
}
