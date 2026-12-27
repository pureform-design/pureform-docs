import {
    buildPageFeedbackPayload,
    type PageFeedbackPayload,
} from "@pureform-docs/core";
import { Button } from "@pureform/solid-web/button";
import { Text } from "@pureform/solid-web/text";
import { TextArea } from "@pureform/solid-web/text-area";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, Show } from "solid-js";

import { useDocsContext } from "../context.js";
import { useDocsSlots } from "../styling.js";

const FEEDBACK_SLOTS = {
    root: "pf-docs-feedback",
    prompt: "pf-docs-feedback-prompt",
    actions: "pf-docs-feedback-actions",
    form: "pf-docs-feedback-form",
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
 * Compact "Was this page helpful?" widget built on Pureform `Button`, `Textarea`, and `Text`.
 */
export function PageFeedback(props: PageFeedbackProps): JSX.Element {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFeedback", FEEDBACK_SLOTS);
    const pathname = ctx.adapter.usePathname();
    const pageUrl = () => props.url ?? pathname();
    const resetKey = () => `${props.url ?? ""}\0${pathname()}`;

    const [helpful, setHelpful] = createSignal<boolean | undefined>(undefined);
    const [comment, setComment] = createSignal("");
    const [submitted, setSubmitted] = createSignal(false);
    const [submitting, setSubmitting] = createSignal(false);

    let previousResetKey: string | undefined;
    createEffect(resetKey, (nextResetKey) => {
        if (previousResetKey === undefined) {
            previousResetKey = nextResetKey;
            return;
        }
        if (nextResetKey === previousResetKey) return;
        previousResetKey = nextResetKey;
        setHelpful(undefined);
        setComment("");
        setSubmitted(false);
        setSubmitting(false);
    });

    const handleSubmit = async (form?: HTMLFormElement) => {
        const vote = helpful();
        if (vote === undefined || submitting()) return;
        const targetResetKey = resetKey();
        const targetUrl = pageUrl();
        const formComment = form
            ? new FormData(form).get("comment")
            : undefined;
        const rawComment =
            typeof formComment === "string" && formComment.length > 0
                ? formComment
                : comment();
        setSubmitting(true);
        try {
            await props.onSubmit(
                buildPageFeedbackPayload(targetUrl, vote, rawComment),
            );
            if (resetKey() === targetResetKey) {
                setSubmitted(true);
            }
        } finally {
            if (resetKey() === targetResetKey) {
                setSubmitting(false);
            }
        }
    };

    return (
        <section aria-label="Page feedback" class={slots().root}>
            <Show
                when={!submitted()}
                fallback={
                    <Text as="p" textStyle="bodyMedium" class={slots().thanks}>
                        {props.thankYouMessage ?? "Thanks for your feedback!"}
                    </Text>
                }
            >
                <Text as="div" textStyle="labelLarge" class={slots().prompt}>
                    {props.prompt ?? "Was this page helpful?"}
                </Text>
                <div class={slots().actions}>
                    <Button
                        variant="outlined"
                        size="small"
                        selected={helpful() === true}
                        label="Yes"
                        onClick={() => setHelpful(true)}
                    />
                    <Button
                        variant="outlined"
                        size="small"
                        selected={helpful() === false}
                        label="No"
                        onClick={() => setHelpful(false)}
                    />
                </div>
                <Show when={helpful() !== undefined}>
                    <form
                        class={slots().form}
                        onSubmit={(event) => {
                            event.preventDefault();
                            void handleSubmit(event.currentTarget);
                        }}
                    >
                        <TextArea
                            name="comment"
                            variant="outlined"
                            aria-label="Additional feedback"
                            rows={3}
                            placeholder={
                                props.commentPlaceholder ??
                                "Optional: tell us what worked or what could be improved..."
                            }
                            value={comment()}
                            onValueChange={(details) =>
                                setComment(details.value)
                            }
                        />
                        <div>
                            <Button
                                type="submit"
                                variant="filled"
                                size="small"
                                disabled={submitting()}
                                label={
                                    submitting()
                                        ? "Sending..."
                                        : "Send feedback"
                                }
                            />
                        </div>
                    </form>
                </Show>
            </Show>
        </section>
    );
}
