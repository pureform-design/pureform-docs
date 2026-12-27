import {
    hasTypeTableDefaults,
    hasTypeTableDescriptions,
    normalizeTypeTableProperties,
    type TypeTableInput,
    type TypeTableProperty,
} from "@pureform-docs/core";
import { Badge } from "@pureform-mdx/solid-web";
import { Table } from "@pureform/solid-web/table";
import { For, Show, createMemo } from "solid-js";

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

export function TypeTable(props: TypeTableProps) {
    const slots = useDocsSlots("docsTypeTable", TYPE_TABLE_SLOTS);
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
                    ? `${slots().root} ${props.className}`
                    : slots().root
            }
            data-pf-docs-type-table=""
        >
            <Show when={props.title}>
                {(title) => (
                    <div class={slots().header}>
                        <p class={slots().title}>{title()}</p>
                    </div>
                )}
            </Show>
            <div class={slots().scroll}>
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
                                        <code class={slots().prop}>
                                            {prop.name}
                                        </code>
                                        <Show when={prop.required}>
                                            <span
                                                class={slots().required}
                                                title="Required"
                                                aria-label="required"
                                            >
                                                *
                                            </span>
                                        </Show>
                                        <Show when={prop.deprecated}>
                                            <Badge
                                                class={slots().deprecated}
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
                                        <code class={slots().type}>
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
                                                <code
                                                    class={slots().defaultValue}
                                                >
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
                                                <span
                                                    class={
                                                        slots().deprecatedNote
                                                    }
                                                >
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
