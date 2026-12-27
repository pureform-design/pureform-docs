import {
    hasTypeTableDefaults,
    hasTypeTableDescriptions,
    normalizeTypeTableProperties,
    type TypeTableInput,
    type TypeTableProperty,
} from "@pureform-docs/core";
import { Badge } from "@pureform-mdx/react-web";
import { Table } from "@pureform/react-web/table";

import { useDocsSlots } from "../styling.js";

const TYPE_TABLE_SLOTS = {
    root: "pf-docs-type-table",
    header: "pf-docs-type-table-header",
    title: "pf-docs-type-table-title",
    scroll: "pf-docs-type-table-scroll",
    prop: "pf-docs-type-table-prop",
    required: "pf-docs-type-table-required",
    type: "pf-docs-type-table-type",
    defaultValue: "pf-docs-type-table-default",
    deprecated: "pf-docs-type-table-deprecated",
    deprecatedNote: "pf-docs-type-table-deprecated-note",
} as const;

export interface TypeTableProps {
    /**
     * Properties to render — accepts either an array of `TypeTableProperty`
     * (e.g. from `@pureform-docs/typescript`) or a record keyed by property name.
     */
    readonly type: TypeTableInput;
    /** Optional heading rendered above the table. */
    readonly title?: string | undefined;
    readonly className?: string | undefined;
}

export type { TypeTableInput, TypeTableProperty };

export function TypeTable({ type, title, className }: TypeTableProps) {
    const slots = useDocsSlots("docsTypeTable", TYPE_TABLE_SLOTS);
    const properties = normalizeTypeTableProperties(type);
    const showDefault = hasTypeTableDefaults(properties);
    const showDescription = hasTypeTableDescriptions(properties);

    return (
        <div
            className={className ? `${slots.root} ${className}` : slots.root}
            data-pf-docs-type-table=""
        >
            {title ? (
                <div className={slots.header}>
                    <p className={slots.title}>{title}</p>
                </div>
            ) : null}
            <div className={slots.scroll}>
                <Table.Root aria-label={title ?? "Type properties"}>
                    <Table.Header>
                        <Table.HeaderRow>
                            <Table.HeaderCell column="name">
                                Property
                            </Table.HeaderCell>
                            <Table.HeaderCell column="type">
                                Type
                            </Table.HeaderCell>
                            {showDefault ? (
                                <Table.HeaderCell column="default">
                                    Default
                                </Table.HeaderCell>
                            ) : null}
                            {showDescription ? (
                                <Table.HeaderCell column="description">
                                    Description
                                </Table.HeaderCell>
                            ) : null}
                        </Table.HeaderRow>
                    </Table.Header>
                    <Table.Body>
                        {properties.map((prop, index) => (
                            <Table.Row
                                key={prop.name}
                                value={prop.name}
                                index={index}
                            >
                                <Table.Cell>
                                    <code className={slots.prop}>
                                        {prop.name}
                                    </code>
                                    {prop.required ? (
                                        <span
                                            className={slots.required}
                                            title="Required"
                                            aria-label="required"
                                        >
                                            *
                                        </span>
                                    ) : null}
                                    {prop.deprecated ? (
                                        <Badge
                                            className={slots.deprecated}
                                            title={
                                                typeof prop.deprecated ===
                                                "string"
                                                    ? prop.deprecated
                                                    : "Deprecated"
                                            }
                                        >
                                            Deprecated
                                        </Badge>
                                    ) : null}
                                </Table.Cell>
                                <Table.Cell>
                                    <code className={slots.type}>
                                        {prop.type}
                                    </code>
                                </Table.Cell>
                                {showDefault ? (
                                    <Table.Cell>
                                        {prop.defaultValue !== undefined ? (
                                            <code
                                                className={slots.defaultValue}
                                            >
                                                {prop.defaultValue}
                                            </code>
                                        ) : (
                                            <span aria-hidden="true">—</span>
                                        )}
                                    </Table.Cell>
                                ) : null}
                                {showDescription ? (
                                    <Table.Cell>
                                        {prop.description ? (
                                            <span>{prop.description}</span>
                                        ) : null}
                                        {typeof prop.deprecated === "string" ? (
                                            <span
                                                className={slots.deprecatedNote}
                                            >
                                                {prop.description ? " " : ""}
                                                Deprecated: {prop.deprecated}
                                            </span>
                                        ) : null}
                                    </Table.Cell>
                                ) : null}
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>
            </div>
        </div>
    );
}
