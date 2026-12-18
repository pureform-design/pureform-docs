import type {
    SearchDocument,
    SearchEngine,
    SearchHit,
    SearchQuery,
} from "@pureform-docs/core";
import MiniSearch, { type AsPlainObject, type Options } from "minisearch";

export interface MiniSearchEngineOptions {
    readonly fuzzy?: number | boolean | undefined;
    readonly prefix?: boolean | undefined;
}

interface MiniSearchDocRecord {
    readonly id: string;
    readonly url: string;
    readonly title: string;
    readonly description: string;
    readonly headingsText: string;
    readonly content: string;
    readonly locale: string;
    readonly tag: string;
}

const MINISEARCH_OPTIONS: Options<MiniSearchDocRecord> = {
    idField: "id",
    fields: ["title", "headingsText", "description", "content"],
    storeFields: [
        "id",
        "url",
        "title",
        "description",
        "content",
        "locale",
        "tag",
    ],
};

export function createMiniSearchEngine(
    options: MiniSearchEngineOptions = {},
): SearchEngine<AsPlainObject> {
    let mini = new MiniSearch<MiniSearchDocRecord>(MINISEARCH_OPTIONS);

    return {
        name: "minisearch",

        index(documents: readonly SearchDocument[]): void {
            mini = new MiniSearch<MiniSearchDocRecord>(MINISEARCH_OPTIONS);
            if (documents.length === 0) return;

            const records: MiniSearchDocRecord[] = documents.map((doc) => ({
                id: doc.id,
                url: doc.url,
                title: doc.title,
                description: doc.description ?? "",
                headingsText: doc.headings.map((h) => h.content).join(" "),
                content: doc.content,
                locale: doc.locale ?? "",
                tag: doc.tag ?? "",
            }));

            mini.addAll(records);
        },

        search(query: SearchQuery): readonly SearchHit[] {
            const term = query.query.trim();
            if (!term) return [];

            const limit = query.limit ?? 10;
            const results = mini.search(term, {
                prefix: options.prefix ?? true,
                fuzzy: options.fuzzy ?? 0.2,
                boost: {
                    title: 4,
                    headingsText: 3,
                    description: 2,
                    content: 1,
                },
                filter: (result) => {
                    if (
                        query.locale !== undefined &&
                        result.locale !== query.locale
                    ) {
                        return false;
                    }
                    if (query.tag !== undefined && result.tag !== query.tag) {
                        return false;
                    }
                    return true;
                },
            });

            return results.slice(0, limit).map((res) => {
                const url = String(res.url ?? "");
                const title = String(res.title ?? "");
                const description = String(res.description ?? "");
                const content = String(res.content ?? "");
                return {
                    id: String(res.id),
                    url,
                    type: "page" as const,
                    title,
                    content: description || content.slice(0, 140),
                    score: res.score,
                };
            });
        },

        serialize(): AsPlainObject {
            return mini.toJSON();
        },

        deserialize(data: AsPlainObject): void {
            mini = MiniSearch.loadJS<MiniSearchDocRecord>(
                data,
                MINISEARCH_OPTIONS,
            );
        },
    };
}
