"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

interface SubmitButtonProps {
    children: ReactNode;
    variant?: Variant;
    size?: "sm" | "md";
    block?: boolean;
    name?: string;
    value?: string;
    pendingLabel?: string;
    /** Two-step confirmation: the first click arms the button, the second submits. */
    confirmLabel?: string;
    className?: string;
    /** Id of a form elsewhere on the page that this button submits. */
    form?: string;
}

const ARM_TIMEOUT_MS = 4000;

/**
 * Submit button for native (non-JS) form POSTs. Shows progress and blocks
 * double submits without ever setting `disabled`, which would drop the
 * button's own name/value from the submitted form data.
 */
export default function SubmitButton({
    children,
    variant = "primary",
    size = "md",
    block = false,
    name,
    value,
    pendingLabel,
    confirmLabel,
    className,
    form,
}: SubmitButtonProps) {
    const ref = useRef<HTMLButtonElement>(null);
    const submitting = useRef(false);
    const [pending, setPending] = useState(false);
    const [armed, setArmed] = useState(false);

    useEffect(() => {
        const button = ref.current;
        const form = button?.form;
        if (!button || !form) return undefined;

        const onSubmit = (event: SubmitEvent) => {
            if (event.submitter !== button) return;
            if (submitting.current) {
                event.preventDefault();
                return;
            }
            submitting.current = true;
            setPending(true);
        };
        // Back/forward cache restores the page in its submitting state.
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted) {
                submitting.current = false;
                setPending(false);
                setArmed(false);
            }
        };
        form.addEventListener("submit", onSubmit);
        window.addEventListener("pageshow", onPageShow);
        return () => {
            form.removeEventListener("submit", onSubmit);
            window.removeEventListener("pageshow", onPageShow);
        };
    }, []);

    useEffect(() => {
        if (!armed) return undefined;
        const timer = window.setTimeout(() => setArmed(false), ARM_TIMEOUT_MS);
        return () => window.clearTimeout(timer);
    }, [armed]);

    const classes = [
        "qdb-btn",
        `qdb-btn-${variant}`,
        size === "sm" ? "qdb-btn-sm" : "",
        block ? "qdb-btn-block" : "",
        className ?? "",
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <button
            ref={ref}
            type="submit"
            form={form}
            name={name}
            value={value}
            className={classes}
            aria-disabled={pending || undefined}
            data-armed={armed || undefined}
            onClick={event => {
                if (pending) {
                    event.preventDefault();
                    return;
                }
                if (confirmLabel && !armed) {
                    event.preventDefault();
                    setArmed(true);
                }
            }}
        >
            {pending && <span className="qdb-spinner" aria-hidden="true" />}
            <span>{pending ? pendingLabel ?? children : armed ? confirmLabel : children}</span>
        </button>
    );
}
