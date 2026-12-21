import type { PageFeedbackPayload } from "@pureform-docs/core";
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const FEEDBACK_SLOTS = {
    root: "pf-docs-feedback",
    prompt: "pf-docs-feedback-prompt",
    actions: "pf-docs-feedback-actions",
    button: "pf-docs-feedback-button",
    form: "pf-docs-feedback-form",
    textarea: "pf-docs-feedback-textarea",
    submit: "pf-docs-feedback-submit",
    thanks: "pf-docs-feedback-thanks",
} as const;

export interface PageFeedbackProps {
    readonly onSubmit: (payload: PageFeedbackPayload) => void | Promise<void>;
    readonly url?: string | undefined;
    readonly prompt?: string | undefined;
    readonly thankYouMessage?: string | undefined;
    readonly commentPlaceholder?: string | undefined;
}

/**
 * Compact "Was this page helpful?" widget with optional freeform comment submission.
 */
export function PageFeedback(props: PageFeedbackProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFeedback", FEEDBACK_SLOTS);
    const pathname = ctx.adapter.usePathname();

    const [helpful, setHelpful] = createSignal<boolean | undefined>(undefined);
    const [comment, setComment] = createSignal("");
    const [submitted, setSubmitted] = createSignal(false);
    const [submitting, setSubmitting] = createSignal(false);
    let textareaEl: HTMLTextAreaElement | undefined;

    const handleSubmit = async () => {
        const vote = helpful();
        if (vote === undefined || submitting()) return;
        setSubmitting(true);
        try {
            const trimmed = (textareaEl?.value ?? comment()).trim();
            await props.onSubmit({
                url: props.url ?? pathname(),
                helpful: vote,
                ...(trimmed.length > 0 ? { comment: trimmed } : {}),
            });
            setSubmitted(true);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section aria-label="Page feedback" class={slots().root}>
            <Show
                when={!submitted()}
                fallback={
                    <p class={slots().thanks}>
                        {props.thankYouMessage ?? "Thanks for your feedback!"}
                    </p>
                }
            >
                <div class={slots().prompt}>
                    {props.prompt ?? "Was this page helpful?"}
                </div>
                <div class={slots().actions}>
                    <button
                        type="button"
                        class={slots().button}
                        aria-pressed={helpful() === true ? "true" : "false"}
                        data-selected={helpful() === true ? "" : undefined}
                        onClick={() => setHelpful(true)}
                    >
                        Yes
                    </button>
                    <button
                        type="button"
                        class={slots().button}
                        aria-pressed={helpful() === false ? "true" : "false"}
                        data-selected={helpful() === false ? "" : undefined}
                        onClick={() => setHelpful(false)}
                    >
                        No
                    </button>
                </div>
                <Show when={helpful() !== undefined}>
                    <form
                        class={slots().form}
                        onSubmit={(event) => {
                            event.preventDefault();
                            void handleSubmit();
                        }}
                    >
                        <textarea
                            ref={(el) => {
                                textareaEl = el;
                            }}
                            class={slots().textarea}
                            aria-label="Additional feedback"
                            placeholder={
                                props.commentPlaceholder ??
                                "Optional: tell us what worked or what could be improved..."
                            }
                            value={comment()}
                            onInput={(event) =>
                                setComment(
                                    (event.target as HTMLTextAreaElement).value,
                                )
                            }
                            onChange={(event) =>
                                setComment(
                                    (event.target as HTMLTextAreaElement).value,
                                )
                            }
                        />
                        <button
                            type="submit"
                            class={slots().submit}
                            disabled={submitting()}
                        >
                            {submitting() ? "Sending..." : "Send feedback"}
                        </button>
                    </form>
                </Show>
            </Show>
        </section>
    );
}
