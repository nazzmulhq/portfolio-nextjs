"use client";

import Link from "next/link";
import { FC, useEffect, useRef, useState } from "react";
import MagneticButton from "./MagneticButton";

const HeroActions: FC<{ email: string; className?: string }> = ({
    email,
    className = "mt-8",
}) => {
    const [copied, setCopied] = useState(false);
    const resetTimer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(resetTimer.current), []);

    const copyEmail = async () => {
        try {
            await navigator.clipboard.writeText(email);
            setCopied(true);
            window.clearTimeout(resetTimer.current);
            resetTimer.current = window.setTimeout(
                () => setCopied(false),
                2000,
            );
        } catch {
            // Clipboard is blocked (insecure origin, permissions) — fall back to the mail client.
            window.location.href = `mailto:${email}`;
        }
    };

    return (
        <div className={`${className} flex flex-wrap items-center gap-3`}>
            <MagneticButton
                className="pf-btn pf-btn--primary"
                onClick={() =>
                    document
                        .getElementById("works")
                        ?.scrollIntoView({ behavior: "smooth" })
                }
            >
                See my work
                <svg
                    aria-hidden
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    viewBox="0 0 24 24"
                >
                    <path
                        d="M12 5v14m0 0-6-6m6 6 6-6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </MagneticButton>

            <Link className="pf-btn pf-btn--line" href="/cv">
                View CV
            </Link>

            <button
                aria-live="polite"
                className="pf-btn pf-btn--quiet"
                onClick={copyEmail}
                title="Copy email address"
                type="button"
            >
                <svg
                    aria-hidden
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                >
                    {copied ? (
                        <path
                            d="m5 13 4 4L19 7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    ) : (
                        <path
                            d="M8 16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2m-6 12h8a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2Z"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    )}
                </svg>
                {copied ? "Email copied" : email}
            </button>
        </div>
    );
};

export default HeroActions;
