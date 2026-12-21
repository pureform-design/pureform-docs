"use client";

import type { PageFeedbackPayload } from "@pureform-docs/core";
import { useState, type ReactNode } from "react";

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
export function PageFeedback(props: PageFeedbackProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFeedback", FEEDBACK_SLOTS);
    const pathname = ctx.adapter.usePathname()();

    const [helpful, setHelpful] = useState<boolean | undefined>(undefined);
    const [comment, setComment] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async () => {
        if (helpful === undefined || submitting) return;
        setSubmitting(true);
        try {
            const trimmed = comment.trim();
            await props.onSubmit({
                url: props.url ?? pathname,
                helpful,
                ...(trimmed.length > 0 ? { comment: trimmed } : {}),
            });
            setSubmitted(true);
        } finally {
            setSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <section aria-label="Page feedback" className={slots.root}>
                <p className={slots.thanks}>
                    {props.thankYouMessage ?? "Thanks for your feedback!"}
                </p>
            </section>
        );
    }

    return (
        <section aria-label="Page feedback" className={slots.root}>
            <div className={slots.prompt}>
                {props.prompt ?? "Was this page helpful?"}
            </div>
            <div className={slots.actions}>
                <button
                    type="button"
                    className={slots.button}
                    aria-pressed={helpful === true}
                    data-selected={helpful === true ? "" : undefined}
                    onClick={() => setHelpful(true)}
                >
                    Yes
                </button>
                <button
                    type="button"
                    className={slots.button}
                    aria-pressed={helpful === false}
                    data-selected={helpful === false ? "" : undefined}
                    onClick={() => setHelpful(false)}
                >
                    No
                </button>
            </div>
            {helpful !== undefined ? (
                <form
                    className={slots.form}
                    onSubmit={(event) => {
                        event.preventDefault();
                        void handleSubmit();
                    }}
                >
                    <textarea
                        className={slots.textarea}
                        aria-label="Additional feedback"
                        placeholder={
                            props.commentPlaceholder ??
                            "Optional: tell us what worked or what could be improved..."
                        }
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                    />
                    <button
                        type="submit"
                        className={slots.submit}
                        disabled={submitting}
                    >
                        {submitting ? "Sending..." : "Send feedback"}
                    </button>
                </form>
            ) : null}
        </section>
    );
}
