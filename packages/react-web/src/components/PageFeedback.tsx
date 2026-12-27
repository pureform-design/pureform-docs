"use client";

import {
    buildPageFeedbackPayload,
    type PageFeedbackPayload,
} from "@pureform-docs/core";
import { Button } from "@pureform/react-web/button";
import { Text } from "@pureform/react-web/text";
import { TextArea } from "@pureform/react-web/text-area";
import { useEffect, useRef, useState, type ReactNode } from "react";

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
export function PageFeedback(props: PageFeedbackProps): ReactNode {
    const ctx = useDocsContext();
    const slots = useDocsSlots("docsFeedback", FEEDBACK_SLOTS);
    const pathname = ctx.adapter.usePathname()();
    const pageUrl = props.url ?? pathname;
    const resetKey = `${props.url ?? ""}\0${pathname}`;

    const [helpful, setHelpful] = useState<boolean | undefined>(undefined);
    const [comment, setComment] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const resetKeyRef = useRef(resetKey);
    resetKeyRef.current = resetKey;

    const previousResetKeyRef = useRef(resetKey);
    useEffect(() => {
        if (previousResetKeyRef.current === resetKey) return;
        previousResetKeyRef.current = resetKey;
        setHelpful(undefined);
        setComment("");
        setSubmitted(false);
        setSubmitting(false);
    }, [resetKey]);

    const handleSubmit = async (form?: HTMLFormElement) => {
        if (helpful === undefined || submitting) return;
        const targetResetKey = resetKey;
        const targetUrl = pageUrl;
        const formComment = form
            ? new FormData(form).get("comment")
            : undefined;
        const rawComment =
            typeof formComment === "string" && formComment.length > 0
                ? formComment
                : comment;
        setSubmitting(true);
        try {
            await props.onSubmit(
                buildPageFeedbackPayload(targetUrl, helpful, rawComment),
            );
            if (resetKeyRef.current === targetResetKey) {
                setSubmitted(true);
            }
        } finally {
            if (resetKeyRef.current === targetResetKey) {
                setSubmitting(false);
            }
        }
    };

    if (submitted) {
        return (
            <section aria-label="Page feedback" className={slots.root}>
                <Text as="p" textStyle="bodyMedium" className={slots.thanks}>
                    {props.thankYouMessage ?? "Thanks for your feedback!"}
                </Text>
            </section>
        );
    }

    return (
        <section aria-label="Page feedback" className={slots.root}>
            <Text as="div" textStyle="labelLarge" className={slots.prompt}>
                {props.prompt ?? "Was this page helpful?"}
            </Text>
            <div className={slots.actions}>
                <Button
                    variant="outlined"
                    size="small"
                    selected={helpful === true}
                    label="Yes"
                    onClick={() => setHelpful(true)}
                />
                <Button
                    variant="outlined"
                    size="small"
                    selected={helpful === false}
                    label="No"
                    onClick={() => setHelpful(false)}
                />
            </div>
            {helpful !== undefined ? (
                <form
                    className={slots.form}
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
                        value={comment}
                        onValueChange={(details) => setComment(details.value)}
                    />
                    <div>
                        <Button
                            type="submit"
                            variant="filled"
                            size="small"
                            disabled={submitting}
                            label={submitting ? "Sending..." : "Send feedback"}
                        />
                    </div>
                </form>
            ) : null}
        </section>
    );
}
