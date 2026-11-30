"use client";

import { useState } from "react";

export default function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <button
            type="button"
            className="qdb-btn qdb-btn-secondary qdb-btn-sm"
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                } catch {
                    setCopied(false);
                }
            }}
        >
            <span aria-live="polite">{copied ? "Copied" : label}</span>
        </button>
    );
}
