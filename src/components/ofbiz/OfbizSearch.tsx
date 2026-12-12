"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { OfbizCompactSearchEntry } from "@src/lib/ofbiz/types";

const SearchIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle
            cx="10.5"
            cy="10.5"
            r="6.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
        />
        <path
            d="m15.5 15.5 5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
        />
    </svg>
);

export default function OfbizSearch({
    entries,
}: {
    entries: OfbizCompactSearchEntry[];
}) {
    const [q, setQ] = useState("");
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [expanded, setExpanded] = useState(false);
    const boxRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listId = useId();
    const pathname = usePathname();
    const router = useRouter();

    const [lastPath, setLastPath] = useState(pathname);
    if (pathname !== lastPath) {
        setLastPath(pathname);
        setOpen(false);
        setExpanded(false);
        setQ("");
    }

    const expand = () => {
        flushSync(() => setExpanded(true));
        inputRef.current?.focus();
    };

    const collapse = () => {
        setExpanded(false);
        setOpen(false);
        setQ("");
    };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                flushSync(() => setExpanded(true));
                inputRef.current?.focus();
                setOpen(true);
            } else if (e.key === "Escape") {
                setOpen(false);
                setExpanded(false);
            }
        };
        const onPointerDown = (e: MouseEvent) => {
            if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        window.addEventListener("keydown", onKey);
        document.addEventListener("mousedown", onPointerDown);
        return () => {
            window.removeEventListener("keydown", onKey);
            document.removeEventListener("mousedown", onPointerDown);
        };
    }, []);

    const hits = useMemo(() => {
        const term = q.trim().toLowerCase();
        if (!term) return [];
        const scored: { entry: OfbizCompactSearchEntry; score: number }[] = [];
        for (const entry of entries) {
            const name = entry.t.toLowerCase();
            const cls = entry.m.toLowerCase();
            const dom = entry.d.toLowerCase();
            let score = 0;
            if (name === term) score = 100;
            else if (name.startsWith(term)) score = 70;
            else if (name.includes(term)) score = 40;
            else if (cls.includes(term)) score = 25;
            else if (dom.includes(term)) score = 15;
            if (score > 0) {
                scored.push({
                    entry,
                    score: score + (entry.r > 0 ? 5 : 0),
                });
            }
        }
        scored.sort((a, b) => b.score - a.score || b.entry.r - a.entry.r);
        return scored.slice(0, 14).map(s => s.entry);
    }, [entries, q]);

    const currentActive = Math.min(active, Math.max(0, hits.length - 1));

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive(prev => Math.min(hits.length - 1, prev + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive(prev => Math.max(0, prev - 1));
        } else if (e.key === "Enter" && hits[currentActive]) {
            e.preventDefault();
            const target = hits[currentActive];
            setOpen(false);
            setExpanded(false);
            router.push(`/ofbiz/${target.d}/${target.t}`);
        }
    };

    return (
        <div
            ref={boxRef}
            className={`ofb-search${expanded ? " is-expanded" : ""}`}
        >
            <button
                type="button"
                aria-label="Search 860 tables"
                className="ofb-search-toggle"
                onClick={expand}
            >
                <SearchIcon />
            </button>

            <div className="ofb-search-field">
                <SearchIcon />
                <input
                    ref={inputRef}
                    type="search"
                    role="combobox"
                    value={q}
                    placeholder="৮৬০টি টেবিল খুঁজুন (যেমন party, invoice)..."
                    aria-label="Search OFBiz tables"
                    aria-controls={listId}
                    aria-expanded={open && hits.length > 0}
                    onFocus={() => setOpen(true)}
                    onChange={e => {
                        setQ(e.target.value);
                        setOpen(true);
                        setActive(0);
                    }}
                    onKeyDown={handleKeyDown}
                />
                {!expanded && <span className="ofb-search-kbd">⌘K</span>}
                {(expanded || q) && (
                    <button
                        type="button"
                        aria-label="Close search"
                        className="ofb-search-close"
                        onClick={collapse}
                    >
                        ✕
                    </button>
                )}
            </div>

            {open && q.trim().length > 0 && (
                <div id={listId} role="listbox" className="ofb-search-pop">
                    {hits.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-muted">
                            “{q}” নামে কোনো টেবিল পাওয়া যায়নি
                        </div>
                    ) : (
                        hits.map((hit, i) => (
                            <Link
                                key={`${hit.d}-${hit.t}`}
                                href={`/ofbiz/${hit.d}/${hit.t}`}
                                role="option"
                                aria-selected={i === currentActive}
                                className={`ofb-search-hit${i === currentActive ? " is-active" : ""}`}
                                onClick={() => {
                                    setOpen(false);
                                    setExpanded(false);
                                }}
                            >
                                <div className="min-w-0">
                                    <div className="ofb-search-hit-name truncate">
                                        {hit.t}
                                    </div>
                                    <div className="truncate text-[11px] text-muted">
                                        {hit.m} · {hit.dt}
                                    </div>
                                </div>
                                <span className="ofb-search-hit-meta">
                                    {hit.k} cols · {hit.r} rows
                                </span>
                            </Link>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
