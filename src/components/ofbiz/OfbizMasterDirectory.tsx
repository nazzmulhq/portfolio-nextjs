"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { OfbizDomainMeta, OfbizSearchEntry } from "@src/lib/ofbiz/types";
import OfbizRichText from "./OfbizRichText";

const PAGE_SIZE = 30;

export default function OfbizMasterDirectory({
    domains,
    entries,
}: {
    domains: OfbizDomainMeta[];
    entries: OfbizSearchEntry[];
}) {
    const [query, setQuery] = useState("");
    const [domainFilter, setDomainFilter] = useState("all");
    const [classFilter, setClassFilter] = useState("all");
    const [popFilter, setPopFilter] = useState<"all" | "populated" | "empty">(
        "all",
    );
    const [sortBy, setSortBy] = useState<"num" | "rows" | "fks" | "cols">("num");
    const [page, setPage] = useState(1);

    const classifications = useMemo(
        () => [...new Set(entries.map(e => e.c))].sort(),
        [entries],
    );

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = entries.filter(e => {
            if (domainFilter !== "all" && e.d !== domainFilter) return false;
            if (classFilter !== "all" && e.c !== classFilter) return false;
            if (popFilter === "populated" && e.r === 0) return false;
            if (popFilter === "empty" && e.r > 0) return false;
            if (q) {
                const hay = `${e.t} ${e.m} ${e.dt} ${e.p}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        list.sort((a, b) => {
            if (sortBy === "rows") return b.r - a.r || a.num - b.num;
            if (sortBy === "fks") return b.i - a.i || b.o - a.o;
            if (sortBy === "cols") return b.k - a.k || a.num - b.num;
            return a.num - b.num;
        });
        return list;
    }, [entries, query, domainFilter, classFilter, popFilter, sortBy]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const visible = filtered.slice(
        (safePage - 1) * PAGE_SIZE,
        safePage * PAGE_SIZE,
    );

    return (
        <div className="ofb-card space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <input
                    type="search"
                    value={query}
                    onChange={e => {
                        setQuery(e.target.value);
                        setPage(1);
                    }}
                    placeholder="নাম, মডেল বা বাংলা উদ্দেশ্য দিয়ে খুঁজুন..."
                    className="ofb-input lg:col-span-2"
                    aria-label="Filter master table list"
                />

                <select
                    value={domainFilter}
                    onChange={e => {
                        setDomainFilter(e.target.value);
                        setPage(1);
                    }}
                    className="ofb-select"
                    aria-label="Filter by domain"
                >
                    <option value="all">সব ডোমেন (১৭টি)</option>
                    {domains.map(d => (
                        <option key={d.key} value={d.key}>
                            {d.index}. {d.titleBn.split("(")[0].trim()} (
                            {d.tableCount})
                        </option>
                    ))}
                </select>

                <select
                    value={classFilter}
                    onChange={e => {
                        setClassFilter(e.target.value);
                        setPage(1);
                    }}
                    className="ofb-select"
                    aria-label="Filter by entity classification"
                >
                    <option value="all">সব শ্রেণীবিন্যাস</option>
                    {classifications.map(c => (
                        <option key={c} value={c}>
                            {c}
                        </option>
                    ))}
                </select>

                <div className="flex gap-2">
                    <select
                        value={popFilter}
                        onChange={e => {
                            setPopFilter(
                                e.target.value as "all" | "populated" | "empty",
                            );
                            setPage(1);
                        }}
                        className="ofb-select min-w-0 flex-1"
                        aria-label="Filter by live row status"
                    >
                        <option value="all">সব (৮৬০)</option>
                        <option value="populated">ডেটাসম্পন্ন (৪৫১)</option>
                        <option value="empty">খালি (৪০৯)</option>
                    </select>

                    <select
                        value={sortBy}
                        onChange={e => {
                            setSortBy(
                                e.target.value as
                                    | "num"
                                    | "rows"
                                    | "fks"
                                    | "cols",
                            );
                            setPage(1);
                        }}
                        className="ofb-select min-w-0 flex-1"
                        aria-label="Sort tables"
                    >
                        <option value="num">ক্রম (#১–৮৬০)</option>
                        <option value="rows">সর্বোচ্চ রো</option>
                        <option value="fks">সর্বোচ্চ FK হাব</option>
                        <option value="cols">সর্বোচ্চ কলাম</option>
                    </select>
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                    ফলাফল: <strong className="text-fg">{filtered.length}</strong>{" "}
                    টি টেবিল
                </span>
                <span>
                    পৃষ্ঠা {safePage} / {totalPages}
                </span>
            </div>

            <div className="ofb-table-wrap">
                <table className="ofb-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>টেবিল ও মডেল</th>
                            <th>ডোমেন ও শ্রেণীবিন্যাস</th>
                            <th>উদ্দেশ্য (সংক্ষিপ্ত)</th>
                            <th>লাইভ রো / সাইজ</th>
                            <th>কলাম · FK · ইনডেক্স</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map(row => (
                            <tr key={`${row.d}-${row.t}`}>
                                <td className="font-mono text-xs text-faint">
                                    {row.num}
                                </td>
                                <td>
                                    <Link
                                        href={`/ofbiz/${row.d}/${row.t}`}
                                        className="font-mono font-semibold text-accent hover:underline"
                                    >
                                        {row.t}
                                    </Link>
                                    <div className="font-mono text-[11px] text-muted">
                                        {row.m}
                                    </div>
                                </td>
                                <td>
                                    <div className="flex flex-wrap gap-1">
                                        <Link
                                            href={`/ofbiz/${row.d}`}
                                            className="ofb-chip"
                                        >
                                            {row.d}
                                        </Link>
                                        <span className="ofb-chip">{row.c}</span>
                                    </div>
                                </td>
                                <td className="max-w-md text-xs text-muted">
                                    <OfbizRichText text={row.p} />
                                </td>
                                <td className="whitespace-nowrap font-mono text-xs">
                                    <span
                                        className={
                                            row.r > 0
                                                ? "font-semibold text-fg"
                                                : "text-faint"
                                        }
                                    >
                                        {row.r.toLocaleString()} rows
                                    </span>
                                    <div className="text-[11px] text-muted">
                                        {Math.round(row.b / 1024)} KB
                                    </div>
                                </td>
                                <td className="whitespace-nowrap font-mono text-xs text-muted">
                                    {row.k} cols · {row.o}→ · ←{row.i} ·{" "}
                                    {row.x} idx
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="ofb-pager">
                <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="ofb-tab-btn disabled:opacity-40"
                >
                    ← আগের পৃষ্ঠা
                </button>
                <span className="font-mono text-xs text-muted">
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
                    {filtered.length}
                </span>
                <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    className="ofb-tab-btn disabled:opacity-40"
                >
                    পরের পৃষ্ঠা →
                </button>
            </div>
        </div>
    );
}
