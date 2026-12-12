"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { OfbizTableSummary } from "@src/lib/ofbiz/types";
import OfbizRichText from "./OfbizRichText";

export default function OfbizDomainTables({
    domainKey,
    tables,
}: {
    domainKey: string;
    tables: OfbizTableSummary[];
}) {
    const [query, setQuery] = useState("");
    const [cls, setCls] = useState("all");
    const [onlyPopulated, setOnlyPopulated] = useState(false);
    const [sortBy, setSortBy] = useState<"num" | "rows" | "fks">("num");

    const classes = useMemo(
        () => [...new Set(tables.map(t => t.classificationShort))].sort(),
        [tables],
    );

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        const out = tables.filter(t => {
            if (cls !== "all" && t.classificationShort !== cls) return false;
            if (onlyPopulated && t.rows === 0) return false;
            if (q) {
                const hay =
                    `${t.name} ${t.modelClass} ${t.purpose}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
        out.sort((a, b) => {
            if (sortBy === "rows") return b.rows - a.rows || a.num - b.num;
            if (sortBy === "fks") return b.fksInCount - a.fksInCount || a.num - b.num;
            return a.num - b.num;
        });
        return out;
    }, [tables, query, cls, onlyPopulated, sortBy]);

    return (
        <div className="space-y-4">
            <div className="ofb-card grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <input
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="এই ডোমেনের টেবিল খুঁজুন..."
                    className="ofb-input"
                    aria-label="Filter tables in domain"
                />

                <select
                    value={cls}
                    onChange={e => setCls(e.target.value)}
                    className="ofb-select"
                    aria-label="Filter by table classification"
                >
                    <option value="all">সব শ্রেণীবিন্যাস ({tables.length})</option>
                    {classes.map(c => (
                        <option key={c} value={c}>
                            {c}
                        </option>
                    ))}
                </select>

                <select
                    value={sortBy}
                    onChange={e =>
                        setSortBy(e.target.value as "num" | "rows" | "fks")
                    }
                    className="ofb-select"
                    aria-label="Sort domain tables"
                >
                    <option value="num">ক্রম (#{tables[0]?.num ?? 1}–...)</option>
                    <option value="rows">সবচেয়ে বেশি লাইভ রো</option>
                    <option value="fks">সবচেয়ে বেশি Child FK</option>
                </select>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-[var(--surface)] px-3 text-xs font-medium text-fg">
                    <input
                        type="checkbox"
                        checked={onlyPopulated}
                        onChange={e => setOnlyPopulated(e.target.checked)}
                        className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>শুধু ডেটাসম্পন্ন ({tables.filter(t => t.rows > 0).length})</span>
                </label>
            </div>

            <div className="text-xs text-muted">
                প্রদর্শিত: <strong className="text-fg">{filtered.length}</strong> /{" "}
                {tables.length} টি টেবিল
            </div>

            <div className="grid gap-3 md:grid-cols-2">
                {filtered.map(t => (
                    <article
                        key={t.name}
                        id={`table-${t.name}`}
                        className="ofb-domain-card"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs text-faint">
                                #{t.num} · {t.modelClass}
                            </span>
                            <span className="ofb-chip">
                                {t.classificationShort}
                            </span>
                        </div>

                        <div>
                            <h3 className="font-mono text-base font-bold text-fg">
                                <Link
                                    href={`/ofbiz/${domainKey}/${t.name}`}
                                    className="hover:text-accent"
                                >
                                    {t.name}
                                </Link>
                            </h3>
                            <p className="mt-1.5 text-xs leading-relaxed text-muted">
                                <OfbizRichText text={t.purpose} />
                            </p>
                        </div>

                        <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 font-mono text-[11px]">
                            <span className="ofb-chip">
                                {t.columnCount} cols
                            </span>
                            <span
                                className={`ofb-chip${t.rows > 0 ? " ofb-chip--accent" : ""}`}
                            >
                                {t.rows.toLocaleString()} rows · {t.prettySize}
                            </span>
                            <span className="ofb-chip">
                                {t.fksOutCount}→ · ←{t.fksInCount} FK
                            </span>
                            <span className="ofb-chip">
                                {t.indexCount} idx
                            </span>
                        </div>

                        <Link
                            href={`/ofbiz/${domainKey}/${t.name}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                        >
                            বিস্তারিত স্কিমা, SQL ও {t.columnCount}টি ফিল্ড দেখুন →
                        </Link>
                    </article>
                ))}
            </div>
        </div>
    );
}
