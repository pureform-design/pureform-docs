import {
    hasTypeTableDefaults,
    hasTypeTableDescriptions,
    normalizeTypeTableProperties,
    type TypeTableInput,
    type TypeTableProperty,
} from "@pureform-docs/core";
import { Badge } from "@pureform-mdx/solid";
import { Table } from "@pureform/solid/table";
import { Text } from "@pureform/solid/text";
import { For, Show, createMemo } from "solid-js";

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

export function TypeTable(props: TypeTableProps) {
    const properties = createMemo(() =>
        normalizeTypeTableProperties(props.type),
    );
    const showDefault = createMemo(() => hasTypeTableDefaults(properties()));
    const showDescription = createMemo(() =>
        hasTypeTableDescriptions(properties()),
    );

    return (
        <div
            class={
                props.className
                    ? `pf-docs-type-table ${props.className}`
                    : "pf-docs-type-table"
            }
            data-pf-docs-type-table=""
        >
            <Show when={props.title}>
                {(title) => (
                    <Text
                        as="p"
                        textStyle="labelLarge"
                        class="pf-docs-type-table-title"
                    >
                        {title()}
                    </Text>
                )}
            </Show>
            <div class="pf-docs-type-table-scroll">
                <Table.Root aria-label={props.title ?? "Type properties"}>
                    <Table.Header>
                        <Table.HeaderRow>
                            <Table.HeaderCell column="name">
                                Property
                            </Table.HeaderCell>
                            <Table.HeaderCell column="type">
                                Type
                            </Table.HeaderCell>
                            <Show when={showDefault()}>
                                <Table.HeaderCell column="default">
                                    Default
                                </Table.HeaderCell>
                            </Show>
                            <Show when={showDescription()}>
                                <Table.HeaderCell column="description">
                                    Description
                                </Table.HeaderCell>
                            </Show>
                        </Table.HeaderRow>
                    </Table.Header>
                    <Table.Body>
                        <For each={properties()}>
                            {(prop, index) => (
                                <Table.Row value={prop.name} index={index()}>
                                    <Table.Cell>
                                        <code class="pf-docs-type-table-prop">
                                            {prop.name}
                                        </code>
                                        <Show when={prop.required}>
                                            <span
                                                class="pf-docs-type-table-required"
                                                title="Required"
                                                aria-label="required"
                                            >
                                                *
                                            </span>
                                        </Show>
                                        <Show when={prop.deprecated}>
                                            <Badge
                                                class="pf-docs-type-table-deprecated"
                                                title={
                                                    typeof prop.deprecated ===
                                                    "string"
                                                        ? prop.deprecated
                                                        : "Deprecated"
                                                }
                                            >
                                                Deprecated
                                            </Badge>
                                        </Show>
                                    </Table.Cell>
                                    <Table.Cell>
                                        <code class="pf-docs-type-table-type">
                                            {prop.type}
                                        </code>
                                    </Table.Cell>
                                    <Show when={showDefault()}>
                                        <Table.Cell>
                                            <Show
                                                when={
                                                    prop.defaultValue !==
                                                    undefined
                                                }
                                                fallback={
                                                    <span aria-hidden="true">
                                                        —
                                                    </span>
                                                }
                                            >
                                                <code class="pf-docs-type-table-default">
                                                    {prop.defaultValue}
                                                </code>
                                            </Show>
                                        </Table.Cell>
                                    </Show>
                                    <Show when={showDescription()}>
                                        <Table.Cell>
                                            <Show when={prop.description}>
                                                <span>{prop.description}</span>
                                            </Show>
                                            <Show
                                                when={
                                                    typeof prop.deprecated ===
                                                    "string"
                                                }
                                            >
                                                <span class="pf-docs-type-table-deprecated-note">
                                                    {prop.description
                                                        ? " "
                                                        : ""}
                                                    Deprecated:{" "}
                                                    {prop.deprecated as string}
                                                </span>
                                            </Show>
                                        </Table.Cell>
                                    </Show>
                                </Table.Row>
                            )}
                        </For>
                    </Table.Body>
                </Table.Root>
            </div>
        </div>
    );
}
