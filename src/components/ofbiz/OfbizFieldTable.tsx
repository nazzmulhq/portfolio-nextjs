"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { OfbizField } from "@src/lib/ofbiz/types";
import OfbizRichText from "./OfbizRichText";

const AUDIT_COLS = new Set([
    "last_updated_stamp",
    "last_updated_tx_stamp",
    "created_stamp",
    "created_tx_stamp",
]);

export default function OfbizFieldTable({
    fields,
}: {
    fields: OfbizField[];
}) {
    const [q, setQ] = useState("");
    const [hideAudit, setHideAudit] = useState(false);

    const visible = useMemo(() => {
        const term = q.trim().toLowerCase();
        return fields.filter(f => {
            if (hideAudit && AUDIT_COLS.has(f.name)) return false;
            if (term) {
                const hay =
                    `${f.name} ${f.pgType} ${f.whyExists} ${f.businessMeaning}`.toLowerCase();
                if (!hay.includes(term)) return false;
            }
            return true;
        });
    }, [fields, q, hideAudit]);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <input
                    type="search"
                    value={q}
                    onChange={e => setQ(e.target.value)}
                    placeholder="ফিল্ড বা কলাম খুঁজুন..."
                    className="ofb-input min-w-0 flex-1 sm:max-w-xs"
                    aria-label="Filter fields in table"
                />

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-fg">
                    <input
                        type="checkbox"
                        checked={hideAudit}
                        onChange={e => setHideAudit(e.target.checked)}
                        className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>অডিট টাইমস্ট্যাম্প লুকান</span>
                </label>
            </div>

            {/* Desktop Wide Table */}
            <div className="ofb-fields-desktop ofb-table-wrap">
                <table className="ofb-table">
                    <thead>
                        <tr>
                            <th>Field (কলাম)</th>
                            <th>Type &amp; Nullability</th>
                            <th>PK / FK</th>
                            <th>কেন এই ফিল্ডটি আছে (Why It Exists)</th>
                            <th>ব্যবসায়িক ব্যবহার (Business Usage)</th>
                            <th>ভ্যালিডেশন ও নিয়ম (Constraints)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map(f => (
                            <tr key={f.name}>
                                <td className="whitespace-nowrap font-mono text-xs font-semibold text-fg">
                                    {f.name}
                                </td>
                                <td className="whitespace-nowrap font-mono text-xs">
                                    <span className="text-accent">
                                        {f.pgType}
                                    </span>
                                    <div
                                        className={
                                            f.nullable
                                                ? "text-faint"
                                                : "font-bold text-fg"
                                        }
                                    >
                                        {f.nullable ? "NULL" : "NOT NULL"}
                                    </div>
                                </td>
                                <td className="whitespace-nowrap text-xs">
                                    <div className="flex flex-col gap-1">
                                        {f.pk && (
                                            <span className="ofb-chip ofb-chip--accent w-fit">
                                                PK
                                            </span>
                                        )}
                                        {f.fks.map((fk, idx) => (
                                            <Link
                                                key={`${fk.refTable}-${idx}`}
                                                href={`/ofbiz/${fk.refDomain}/${fk.refTable}`}
                                                className="ofb-chip w-fit"
                                            >
                                                FK → {fk.refTable}.{fk.refCol}
                                            </Link>
                                        ))}
                                        {!f.pk && f.fks.length === 0 && (
                                            <span className="text-faint">—</span>
                                        )}
                                    </div>
                                </td>
                                <td className="text-xs text-muted">
                                    <OfbizRichText text={f.whyExists} />
                                </td>
                                <td className="text-xs text-fg">
                                    <OfbizRichText text={f.businessMeaning} />
                                </td>
                                <td className="text-xs text-muted">
                                    <OfbizRichText text={f.constraints} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile & Tablet Stacked Cards */}
            <div className="ofb-fields-mobile">
                {visible.map(f => (
                    <article key={f.name} className="ofb-field-card">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <code className="font-mono text-sm font-bold text-fg">
                                {f.name}
                            </code>
                            <div className="flex flex-wrap gap-1">
                                <span className="ofb-chip">{f.pgType}</span>
                                <span className="ofb-chip">
                                    {f.nullable ? "NULL" : "NOT NULL"}
                                </span>
                                {f.pk && (
                                    <span className="ofb-chip ofb-chip--accent">
                                        PK
                                    </span>
                                )}
                            </div>
                        </div>

                        {f.fks.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                                {f.fks.map((fk, idx) => (
                                    <Link
                                        key={`${fk.refTable}-${idx}`}
                                        href={`/ofbiz/${fk.refDomain}/${fk.refTable}`}
                                        className="ofb-chip ofb-chip--accent"
                                    >
                                        FK → {fk.refTable}.{fk.refCol}
                                    </Link>
                                ))}
                            </div>
                        )}

                        <div className="space-y-1.5 text-xs leading-relaxed">
                            <p className="text-muted">
                                <strong className="text-fg">কেন আছে:</strong>{" "}
                                <OfbizRichText text={f.whyExists} />
                            </p>
                            <p className="text-muted">
                                <strong className="text-fg">
                                    ব্যবসায়িক ব্যবহার:
                                </strong>{" "}
                                <OfbizRichText text={f.businessMeaning} />
                            </p>
                            <p className="text-muted">
                                <strong className="text-fg">নিয়মাবলী:</strong>{" "}
                                <OfbizRichText text={f.constraints} />
                            </p>
                        </div>
                    </article>
                ))}
            </div>
        </div>
    );
}
