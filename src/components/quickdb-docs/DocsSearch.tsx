"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { SearchEntry } from "./nav";

/**
 * Title / heading search over the user guide. The index is a few KB of
 * strings built at compile time, so this is the only client JS on the docs
 * pages besides the theme toggle. Ctrl/Cmd+K focuses it.
 */
export default function DocsSearch({ index }: { index: SearchEntry[] }) {
    const [q, setQ] = useState("");
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listId = useId();
    const router = useRouter();

    const results = useMemo(() => {
        const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
        if (!terms.length) return [];
        return index
            .map(e => {
                const title = e.title.toLowerCase();
                let score = 0;
                for (const t of terms) {
                    if (title.includes(t)) score += 3;
                    else if (e.text.includes(t)) score += 1;
                    else return null;
                }
                return { e, score };
            })
            .filter((r): r is { e: SearchEntry; score: number } => r !== null)
            .sort((a, b) => b.score - a.score)
            .slice(0, 8)
            .map(r => r.e);
    }, [q, index]);

    useEffect(() => {
        const onKey = (ev: KeyboardEvent) => {
            if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
                ev.preventDefault();
                inputRef.current?.focus();
                setOpen(true);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Client-side navigation keeps the header and sidebar mounted.
    const go = (href: string) => {
        setOpen(false);
        setQ("");
        inputRef.current?.blur();
        router.push(href);
    };

    return (
        <div className="qd-search">
            <input
                ref={inputRef}
                type="search"
                value={q}
                placeholder="Search the guide"
                aria-label="Search the QuickDB user guide"
                role="combobox"
                aria-expanded={open && results.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                onChange={ev => {
                    setQ(ev.target.value);
                    setActive(0);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => window.setTimeout(() => setOpen(false), 150)}
                onKeyDown={ev => {
                    if (ev.key === "ArrowDown") {
                        ev.preventDefault();
                        setActive(a => Math.min(a + 1, results.length - 1));
                    } else if (ev.key === "ArrowUp") {
                        ev.preventDefault();
                        setActive(a => Math.max(a - 1, 0));
                    } else if (ev.key === "Enter" && results[active]) {
                        ev.preventDefault();
                        go(results[active].href);
                    } else if (ev.key === "Escape") {
                        setOpen(false);
                        inputRef.current?.blur();
                    }
                }}
            />
            <span className="qd-search-hint" aria-hidden="true">
                Ctrl K
            </span>
            {q && (
                <button
                    type="button"
                    className="qd-search-clear"
                    aria-label="Clear search"
                    // Keep focus in the box, so the results don't blink shut.
                    onMouseDown={ev => ev.preventDefault()}
                    onClick={() => {
                        setQ("");
                        setActive(0);
                        inputRef.current?.focus();
                    }}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path
                            d="M4 4l8 8M12 4l-8 8"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                        />
                    </svg>
                </button>
            )}
            {open && q.trim() && (
                <ul id={listId} className="qd-search-results" role="listbox">
                    {results.length === 0 ? (
                        <li className="qd-search-empty">
                            No pages match “{q}”.
                        </li>
                    ) : (
                        results.map((r, i) => (
                            <li
                                key={r.href}
                                role="option"
                                aria-selected={i === active}
                            >
                                <Link
                                    href={r.href}
                                    onMouseDown={ev => ev.preventDefault()}
                                    onClick={() => {
                                        setOpen(false);
                                        setQ("");
                                    }}
                                >
                                    <strong>{r.title}</strong>
                                    <span>{r.section}</span>
                                </Link>
                            </li>
                        ))
                    )}
                </ul>
            )}
        </div>
    );
}
