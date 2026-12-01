import Link from "next/link";
import type { ReactNode } from "react";

// **bold** · `code` · [[Ctrl+K]] · [label](href) · {{3}}
const TOKEN =
    /(\*\*[^*]+\*\*|`[^`]+`|\[\[[^\]]+\]\]|\[[^\]]+\]\([^)\s]+\)|\{\{\d+\}\})/g;

/** Splits "Ctrl/Cmd+Shift+P" into individual keys joined by "+". */
function Keys({ combo }: { combo: string }) {
    const parts = combo.split("+");
    return (
        <span className="qd-keys">
            {parts.map((k, i) => (
                <span key={`${i}:${k}`}>
                    {i > 0 && <span className="qd-keys-plus">+</span>}
                    <kbd>{k}</kbd>
                </span>
            ))}
        </span>
    );
}

/** Renders the docs' inline markup as React nodes (server-side, no JS shipped). */
export default function Inline({ text }: { text: string }) {
    const out: ReactNode[] = [];
    let last = 0;
    let i = 0;
    for (const m of text.matchAll(TOKEN)) {
        const at = m.index ?? 0;
        if (at > last) out.push(text.slice(last, at));
        const tok = m[0];
        const key = `t${i++}`;
        if (tok.startsWith("**")) {
            out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
        } else if (tok.startsWith("`")) {
            out.push(<code key={key}>{tok.slice(1, -1)}</code>);
        } else if (tok.startsWith("[[")) {
            out.push(<Keys key={key} combo={tok.slice(2, -2)} />);
        } else if (tok.startsWith("{{")) {
            out.push(
                <span
                    key={key}
                    className="qd-marker-inline"
                    aria-label={`marker ${tok.slice(2, -2)}`}
                >
                    {tok.slice(2, -2)}
                </span>,
            );
        } else {
            const close = tok.indexOf("](");
            const label = tok.slice(1, close);
            const href = tok.slice(close + 2, -1);
            out.push(
                href.startsWith("/") || href.startsWith("#") ? (
                    <Link key={key} href={href}>
                        {label}
                    </Link>
                ) : (
                    <a
                        key={key}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        {label}
                    </a>
                ),
            );
        }
        last = at + tok.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return <>{out}</>;
}

/** Plain-text version of inline markup (for metadata, search and alt text). */
export function plain(text: string): string {
    return text
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\[\[([^\]]+)\]\]/g, "$1")
        .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
        .replace(/\{\{\d+\}\}/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

export function slugify(text: string): string {
    return plain(text)
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}
