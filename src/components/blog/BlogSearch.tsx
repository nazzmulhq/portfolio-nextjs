"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

/** [slug, title, [[headingId, headingText], ...]] — see searchIndex(). */
export interface SearchEntry {
    s: string;
    t: string;
    h: [string, string][];
}

interface Hit {
    href: string;
    title: string;
    sub?: string;
    score: number;
}

const norm = (s: string) => s.toLowerCase().normalize("NFC");

/**
 * Search inside one series: post titles and their section headings. The index
 * comes with the series layout, so it loads once per series.
 */
export default function BlogSearch({
    base,
    index,
    label,
}: {
    base: string;
    index: SearchEntry[];
    label: string;
}) {
    const [q, setQ] = useState("");
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const boxRef = useRef<HTMLDivElement>(null);
    const listId = useId();
    const pathname = usePathname();

    // Close and clear the search after navigating (reset during render, not
    // in an effect, so there is no extra render with stale results).
    const [lastPath, setLastPath] = useState(pathname);
    if (pathname !== lastPath) {
        setLastPath(pathname);
        setOpen(false);
        setQ("");
    }

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement | null;
            const typing =
                t &&
                (t.tagName === "INPUT" ||
                    t.tagName === "TEXTAREA" ||
                    t.isContentEditable);
            if (e.key === "/" && !typing) {
                e.preventDefault();
                boxRef.current?.querySelector("input")?.focus();
            }
        };
        const onClick = (e: MouseEvent) => {
            if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("mousedown", onClick);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("mousedown", onClick);
        };
    }, []);

    const hits = useMemo<Hit[]>(() => {
        const words = norm(q).split(/\s+/).filter(Boolean);
        if (!words.length) return [];
        const out: Hit[] = [];
        const href = (s: string) => (s ? `${base}/${s}` : base);
        for (const e of index) {
            const t = norm(e.t);
            if (words.every(w => t.includes(w))) {
                out.push({
                    href: href(e.s),
                    title: e.t,
                    score: t.startsWith(words[0]) ? 0 : 1,
                });
            }
            for (const [id, text] of e.h) {
                const h = norm(text);
                if (words.every(w => h.includes(w) || t.includes(w))) {
                    if (!words.some(w => h.includes(w))) continue;
                    out.push({
                        href: `${href(e.s)}#${id}`,
                        title: text,
                        sub: e.t,
                        score: 2,
                    });
                }
            }
            if (out.length > 400) break;
        }
        return out.sort((a, b) => a.score - b.score).slice(0, 30);
    }, [q, index, base]);

    return (
        <div className="bl-search" ref={boxRef}>
            <input
                type="search"
                value={q}
                placeholder={label}
                aria-label={label}
                role="combobox"
                aria-expanded={open && hits.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                onChange={e => {
                    setQ(e.target.value);
                    setActive(0);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={e => {
                    if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setActive(a => Math.min(a + 1, hits.length - 1));
                    } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setActive(a => Math.max(a - 1, 0));
                    } else if (e.key === "Enter" && hits[active]) {
                        e.preventDefault();
                        boxRef.current
                            ?.querySelector<HTMLAnchorElement>(
                                `[data-hit="${active}"]`,
                            )
                            ?.click();
                    } else if (e.key === "Escape") {
                        setOpen(false);
                    }
                }}
            />
            <kbd className="bl-search-key" aria-hidden="true">
                /
            </kbd>
            {open && q.trim() && (
                <ul className="bl-search-results" id={listId} role="listbox">
                    {hits.length === 0 && (
                        <li className="bl-search-empty">কিছু পাওয়া যায়নি</li>
                    )}
                    {hits.map((h, i) => (
                        <li
                            key={h.href}
                            role="option"
                            aria-selected={i === active}
                        >
                            <Link
                                href={h.href}
                                data-hit={i}
                                className={i === active ? "is-active" : undefined}
                                onMouseEnter={() => setActive(i)}
                                onClick={() => setOpen(false)}
                            >
                                <span>{h.title}</span>
                                {h.sub && <small>{h.sub}</small>}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
