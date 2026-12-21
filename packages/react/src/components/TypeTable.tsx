import {
    hasTypeTableDefaults,
    hasTypeTableDescriptions,
    normalizeTypeTableProperties,
    type TypeTableInput,
    type TypeTableProperty,
} from "@pureform-docs/core";
import { Badge } from "@pureform-mdx/react";
import { Table } from "@pureform/react/table";
import { Text } from "@pureform/react/text";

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
    const properties = normalizeTypeTableProperties(type);
    const showDefault = hasTypeTableDefaults(properties);
    const showDescription = hasTypeTableDescriptions(properties);

    return (
        <div
            className={
                className
                    ? `pf-docs-type-table ${className}`
                    : "pf-docs-type-table"
            }
            data-pf-docs-type-table=""
        >
            {title ? (
                <Text
                    as="p"
                    textStyle="labelLarge"
                    className="pf-docs-type-table-title"
                >
                    {title}
                </Text>
            ) : null}
            <div className="pf-docs-type-table-scroll">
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
                                    <code className="pf-docs-type-table-prop">
                                        {prop.name}
                                    </code>
                                    {prop.required ? (
                                        <span
                                            className="pf-docs-type-table-required"
                                            title="Required"
                                            aria-label="required"
                                        >
                                            *
                                        </span>
                                    ) : null}
                                    {prop.deprecated ? (
                                        <Badge
                                            className="pf-docs-type-table-deprecated"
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
                                    <code className="pf-docs-type-table-type">
                                        {prop.type}
                                    </code>
                                </Table.Cell>
                                {showDefault ? (
                                    <Table.Cell>
                                        {prop.defaultValue !== undefined ? (
                                            <code className="pf-docs-type-table-default">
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
                                            <span className="pf-docs-type-table-deprecated-note">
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
