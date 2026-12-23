import type { CodeCiteProps } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";

export interface LlmOnlyProps {
    readonly children?: JSX.Element;
}

export interface CodeCiteComponentProps extends CodeCiteProps {
    readonly children?: JSX.Element;
}

/**
 * Renders nothing in the browser UI; its Markdown children are preserved in
 * emitted `.md`, `llms.txt`, `llms-full.txt`, and Copy Markdown output for LLM readers.
 */
export function LlmOnly(_props: LlmOnlyProps): JSX.Element {
    return null;
}

/**
 * Renders nothing in the browser UI; emits a structured, commit-pinned source code
 * link / citation in `.md`, `llms.txt`, `llms-full.txt`, and Copy Markdown output.
 */
export function CodeCite(_props: CodeCiteComponentProps): JSX.Element {
    return null;
}
