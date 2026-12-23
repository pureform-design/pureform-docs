import type { CodeCiteProps } from "@pureform-docs/core";
import type { ReactNode } from "react";

export interface LlmOnlyProps {
    readonly children?: ReactNode;
}

export interface CodeCiteComponentProps extends CodeCiteProps {
    readonly children?: ReactNode;
}

/**
 * Renders nothing in the browser UI; its Markdown children are preserved in
 * emitted `.md`, `llms.txt`, `llms-full.txt`, and Copy Markdown output for LLM readers.
 */
export function LlmOnly(_props: LlmOnlyProps): ReactNode {
    return null;
}

/**
 * Renders nothing in the browser UI; emits a structured, commit-pinned source code
 * link / citation in `.md`, `llms.txt`, `llms-full.txt`, and Copy Markdown output.
 */
export function CodeCite(_props: CodeCiteComponentProps): ReactNode {
    return null;
}
