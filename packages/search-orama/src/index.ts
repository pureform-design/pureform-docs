import {
    create,
    insertMultiple,
    load,
    save,
    search,
    type AnyOrama,
    type RawData,
} from "@orama/orama";
import type {
    SearchDocument,
    SearchEngine,
    SearchHit,
    SearchQuery,
} from "@pureform-docs/core";

export interface OramaSearchEngineOptions {
    readonly language?: string | undefined;
    readonly tolerance?: number | undefined;
}

const ORAMA_SCHEMA = {
    docId: "string",
    url: "string",
    title: "string",
    description: "string",
    headingsText: "string",
    content: "string",
    locale: "string",
    tag: "string",
} as const;

interface OramaDocRecord {
    readonly docId: string;
    readonly url: string;
    readonly title: string;
    readonly description: string;
    readonly headingsText: string;
    readonly content: string;
    readonly locale: string;
    readonly tag: string;
}

export function createOramaSearchEngine(
    options: OramaSearchEngineOptions = {},
): SearchEngine<RawData> {
    let db: AnyOrama | undefined;

    const createEmptyDb = () =>
        create({
            schema: ORAMA_SCHEMA,
            ...(options.language !== undefined
                ? { language: options.language }
                : {}),
        });

    return {
        name: "orama",

        async index(documents: readonly SearchDocument[]): Promise<void> {
            db = createEmptyDb();
            if (documents.length === 0) return;

            const records: OramaDocRecord[] = documents.map((doc) => ({
                docId: doc.id,
                url: doc.url,
                title: doc.title,
                description: doc.description ?? "",
                headingsText: doc.headings.map((h) => h.content).join(" "),
                content: doc.content,
                locale: doc.locale ?? "",
                tag: doc.tag ?? "",
            }));

            await insertMultiple(db, records);
        },

        async search(query: SearchQuery): Promise<readonly SearchHit[]> {
            const term = query.query.trim();
            if (!term || !db) return [];

            const where: Record<string, string> = {};
            if (query.locale !== undefined) where.locale = query.locale;
            if (query.tag !== undefined) where.tag = query.tag;

            const result = await search(db, {
                term,
                limit: query.limit ?? 10,
                ...(options.tolerance !== undefined
                    ? { tolerance: options.tolerance }
                    : {}),
                ...(Object.keys(where).length > 0 ? { where } : {}),
                boost: {
                    title: 4,
                    headingsText: 3,
                    description: 2,
                    content: 1,
                },
            });

            return result.hits.map((hit) => {
                const doc = hit.document as unknown as OramaDocRecord;
                return {
                    id: doc.docId,
                    url: doc.url,
                    type: "page" as const,
                    title: doc.title,
                    content: doc.description || doc.content.slice(0, 140),
                    score: hit.score,
                };
            });
        },

        serialize(): RawData {
            if (!db) {
                db = createEmptyDb();
            }
            return save(db);
        },

        deserialize(data: RawData): void {
            db = createEmptyDb();
            load(db, data);
        },
    };
}
