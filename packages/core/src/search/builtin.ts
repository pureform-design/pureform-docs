import type {
    SearchDocument,
    SearchEngine,
    SearchHit,
    SearchQuery,
} from "../types.js";

export interface BuiltinSearchIndexData {
    readonly version: 1;
    readonly documents: readonly SearchDocument[];
}

function tokenize(text: string): string[] {
    return text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]+/gu, " ")
        .split(/\s+/)
        .filter((token) => token.length > 0);
}

interface IndexedEntry {
    readonly doc: SearchDocument;
    readonly titleTokens: readonly string[];
    readonly descTokens: readonly string[];
    readonly contentTokens: readonly string[];
    readonly headingTokens: readonly {
        readonly id: string;
        readonly content: string;
        readonly tokens: readonly string[];
    }[];
    readonly termFreq: ReadonlyMap<string, number>;
    readonly docLength: number;
}

function buildEntry(doc: SearchDocument): IndexedEntry {
    const titleTokens = tokenize(doc.title);
    const descTokens = doc.description ? tokenize(doc.description) : [];
    const contentTokens = tokenize(doc.content);
    const headingTokens = doc.headings.map((h) => ({
        id: h.id,
        content: h.content,
        tokens: tokenize(h.content),
    }));

    const termFreq = new Map<string, number>();
    const addTokens = (tokens: readonly string[], weight: number) => {
        for (const t of tokens) {
            termFreq.set(t, (termFreq.get(t) ?? 0) + weight);
        }
    };

    addTokens(titleTokens, 4);
    addTokens(descTokens, 2);
    for (const h of headingTokens) {
        addTokens(h.tokens, 3);
    }
    addTokens(contentTokens, 1);

    const docLength = Math.max(
        1,
        titleTokens.length +
            descTokens.length +
            contentTokens.length +
            headingTokens.reduce((acc, h) => acc + h.tokens.length, 0),
    );

    return {
        doc,
        titleTokens,
        descTokens,
        contentTokens,
        headingTokens,
        termFreq,
        docLength,
    };
}

function makeSnippet(content: string, queryTerms: readonly string[]): string {
    if (!content) return "";
    const lower = content.toLowerCase();
    let bestIdx = -1;
    for (const term of queryTerms) {
        const idx = lower.indexOf(term);
        if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
            bestIdx = idx;
        }
    }
    if (bestIdx === -1) {
        return content.slice(0, 140).trim();
    }
    const start = Math.max(0, bestIdx - 40);
    const end = Math.min(content.length, bestIdx + 120);
    const prefix = start > 0 ? "…" : "";
    const suffix = end < content.length ? "…" : "";
    return `${prefix}${content.slice(start, end).trim()}${suffix}`;
}

export function createBuiltinSearchEngine(): SearchEngine<BuiltinSearchIndexData> {
    let entries: IndexedEntry[] = [];
    let avgDocLength = 1;
    let docFreq = new Map<string, number>();

    const rebuild = (documents: readonly SearchDocument[]) => {
        entries = documents.map(buildEntry);
        docFreq = new Map();
        let totalLength = 0;

        for (const entry of entries) {
            totalLength += entry.docLength;
            for (const term of entry.termFreq.keys()) {
                docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
            }
        }
        avgDocLength = entries.length > 0 ? totalLength / entries.length : 1;
    };

    const scoreEntry = (
        entry: IndexedEntry,
        queryTerms: readonly string[],
    ): number => {
        const N = entries.length;
        const k1 = 1.5;
        const b = 0.75;
        let score = 0;

        for (const qTerm of queryTerms) {
            let tf = entry.termFreq.get(qTerm) ?? 0;
            let matchedTerm = qTerm;

            if (tf === 0) {
                for (const [term, freq] of entry.termFreq.entries()) {
                    if (term.startsWith(qTerm)) {
                        tf += freq * 0.75;
                        matchedTerm = term;
                    }
                }
            }

            if (tf > 0) {
                const df = docFreq.get(matchedTerm) ?? 1;
                const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
                const denom =
                    tf + k1 * (1 - b + (b * entry.docLength) / avgDocLength);
                score += idf * ((tf * (k1 + 1)) / denom);
            }
        }

        const titleLower = entry.doc.title.toLowerCase();
        const joined = queryTerms.join(" ");
        if (titleLower === joined) {
            score += 5;
        } else if (titleLower.includes(joined)) {
            score += 2;
        }

        return score;
    };

    return {
        name: "builtin",
        index(documents) {
            rebuild(documents);
        },
        search(query: SearchQuery): readonly SearchHit[] {
            const terms = tokenize(query.query);
            if (terms.length === 0) return [];

            const limit = query.limit ?? 10;
            const hits: SearchHit[] = [];

            for (const entry of entries) {
                if (
                    query.locale !== undefined &&
                    entry.doc.locale !== undefined &&
                    entry.doc.locale !== query.locale
                ) {
                    continue;
                }
                if (query.tag !== undefined && entry.doc.tag !== query.tag) {
                    continue;
                }

                const baseScore = scoreEntry(entry, terms);
                if (baseScore <= 0) continue;

                let bestHeading:
                    | { readonly id: string; readonly content: string }
                    | undefined;
                for (const h of entry.headingTokens) {
                    const matched = terms.some((t) =>
                        h.tokens.some((ht) => ht === t || ht.startsWith(t)),
                    );
                    if (matched) {
                        bestHeading = h;
                        break;
                    }
                }

                const titleMatched = terms.some((t) =>
                    entry.titleTokens.some(
                        (tt) => tt === t || tt.startsWith(t),
                    ),
                );

                if (!titleMatched && bestHeading) {
                    hits.push({
                        id: `${entry.doc.id}#${bestHeading.id}`,
                        url: `${entry.doc.url}#${bestHeading.id}`,
                        type: "heading",
                        title: entry.doc.title,
                        content: bestHeading.content,
                        score: baseScore,
                    });
                } else {
                    hits.push({
                        id: entry.doc.id,
                        url: entry.doc.url,
                        type: "page",
                        title: entry.doc.title,
                        content:
                            entry.doc.description ??
                            makeSnippet(entry.doc.content, terms),
                        score: baseScore,
                    });
                }
            }

            hits.sort((a, b) => b.score - a.score);
            return hits.slice(0, limit);
        },
        serialize() {
            return {
                version: 1,
                documents: entries.map((e) => e.doc),
            };
        },
        deserialize(data) {
            rebuild(data.documents ?? []);
        },
    };
}
