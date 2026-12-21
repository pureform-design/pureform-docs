/**
 * A single property entry rendered by `<TypeTable>` or extracted by `@pureform-docs/typescript`.
 */
export interface TypeTableProperty {
    readonly name: string;
    readonly type: string;
    readonly required?: boolean | undefined;
    readonly defaultValue?: string | undefined;
    readonly description?: string | undefined;
    readonly deprecated?: string | boolean | undefined;
}

/**
 * Manual map form accepted by `<TypeTable>` alongside `readonly TypeTableProperty[]`.
 */
export type TypeTableRecord = Readonly<
    Record<string, Omit<TypeTableProperty, "name">>
>;

export type TypeTableInput = readonly TypeTableProperty[] | TypeTableRecord;

/**
 * Normalize either an array of `TypeTableProperty` items (for example from
 * `@pureform-docs/typescript`) or a keyed object map into a stable array.
 */
export function normalizeTypeTableProperties(
    input: TypeTableInput,
): readonly TypeTableProperty[] {
    if (Array.isArray(input)) {
        return input;
    }
    return Object.entries(input).map(([name, meta]) => ({
        name,
        ...meta,
    }));
}

/**
 * Whether any property in the table specifies a default value.
 */
export function hasTypeTableDefaults(
    properties: readonly TypeTableProperty[],
): boolean {
    return properties.some(
        (prop) =>
            prop.defaultValue !== undefined && prop.defaultValue.length > 0,
    );
}

/**
 * Whether any property in the table includes a description or deprecation note.
 */
export function hasTypeTableDescriptions(
    properties: readonly TypeTableProperty[],
): boolean {
    return properties.some(
        (prop) =>
            (prop.description !== undefined && prop.description.length > 0) ||
            typeof prop.deprecated === "string",
    );
}
