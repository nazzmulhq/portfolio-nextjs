"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const SCROLL_THRESHOLD = 320;

export default function BackToTop() {
    const pathname = usePathname();
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const update = () => {
            setVisible(window.scrollY > SCROLL_THRESHOLD);
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        return () => window.removeEventListener("scroll", update);
    }, [pathname]);

    const scrollToTop = () => {
        const prefersReduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({
            top: 0,
            behavior: prefersReduced ? "auto" : "smooth",
        });
    };

    return (
        <button
            type="button"
            onClick={scrollToTop}
            aria-label="Go to top"
            title="Go to top"
            tabIndex={visible ? 0 : -1}
            className={`fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] sm:right-6 md:bottom-6 z-40 print:hidden flex h-11 w-11 md:h-10 md:w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--card-border)] bg-[var(--btn-glass-bg)] text-[var(--fg)] [box-shadow:var(--card-shadow)] backdrop-blur-xl backdrop-saturate-150 transition-all duration-300 hover:bg-[var(--btn-glass-hover)] hover:border-[var(--card-border-hover)] hover:text-[var(--accent)] hover:[box-shadow:var(--card-shadow-hover)] hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                visible
                    ? "opacity-100 translate-y-0"
                    : "pointer-events-none opacity-0 translate-y-2"
            }`}
        >
            <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.25}
                viewBox="0 0 24 24"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 15l7-7 7 7"
                />
            </svg>
        </button>
    );
}
