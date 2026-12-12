"use client";

import Link from "next/link";
import { useState } from "react";
import type { OfbizMeta } from "@src/lib/ofbiz/types";

type InsightTab = "populated" | "hubs" | "seed";

function formatKb(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function OfbizLiveInsights({
    topPopulated,
    topHubs,
    liveSnapshots,
}: {
    topPopulated: OfbizMeta["topPopulated"];
    topHubs: OfbizMeta["topHubs"];
    liveSnapshots: OfbizMeta["liveSnapshots"];
}) {
    const [tab, setTab] = useState<InsightTab>("populated");
    const maxRows = topPopulated[0]?.rows || 1;
    const maxFks = topHubs[0]?.incomingFks || 1;

    return (
        <div className="ofb-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="ofb-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "populated"}
                        className={`ofb-tab-btn${tab === "populated" ? " is-active" : ""}`}
                        onClick={() => setTab("populated")}
                    >
                        লাইভ রো ও স্টোরেজ (Top ২০)
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "hubs"}
                        className={`ofb-tab-btn${tab === "hubs" ? " is-active" : ""}`}
                        onClick={() => setTab("hubs")}
                    >
                        FK হাব টেবিলসমূহ (Top ২০)
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "seed"}
                        className={`ofb-tab-btn${tab === "seed" ? " is-active" : ""}`}
                        onClick={() => setTab("seed")}
                    >
                        লাইভ সীড ও স্টেট মেশিন স্ন্যাপশট
                    </button>
                </div>

                <span className="ofb-chip">
                    PostgreSQL · database: ofbiz · schema: core
                </span>
            </div>

            {tab === "populated" && (
                <div className="ofb-table-wrap">
                    <table className="ofb-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>টেবিল</th>
                                <th>ডোমেন</th>
                                <th>লাইভ রো</th>
                                <th className="w-44">বিস্তার (Distribution)</th>
                                <th>সাইজ</th>
                                <th>কলাম</th>
                            </tr>
                        </thead>
                        <tbody>
                            {topPopulated.map((item, idx) => (
                                <tr key={item.name}>
                                    <td className="font-mono text-xs text-faint">
                                        {idx + 1}
                                    </td>
                                    <td>
                                        <Link
                                            href={`/ofbiz/${item.domainKey}/${item.name}`}
                                            className="font-mono font-semibold text-accent hover:underline"
                                        >
                                            {item.name}
                                        </Link>
                                        <div className="text-[11px] text-muted">
                                            {item.modelClass}
                                        </div>
                                    </td>
                                    <td>
                                        <Link
                                            href={`/ofbiz/${item.domainKey}`}
                                            className="ofb-chip"
                                        >
                                            {item.domainKey}
                                        </Link>
                                    </td>
                                    <td className="font-mono font-semibold">
                                        {item.rows.toLocaleString()}
                                    </td>
                                    <td>
                                        <div className="ofb-bar-track">
                                            <div
                                                className="ofb-bar-fill"
                                                style={{
                                                    width: `${Math.max(4, Math.round((item.rows / maxRows) * 100))}%`,
                                                }}
                                            />
                                        </div>
                                    </td>
                                    <td className="font-mono text-xs text-muted">
                                        {formatKb(item.bytes)}
                                    </td>
                                    <td className="font-mono text-xs">
                                        {item.columns}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {tab === "hubs" && (
                <div className="ofb-table-wrap">
                    <table className="ofb-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>হাব টেবিল (Core Hub)</th>
                                <th>ডোমেন</th>
                                <th>ইনকামিং FK (Child Refs)</th>
                                <th className="w-44">গ্র্যাভিটি</th>
                                <th>আউটগোয়িং FK</th>
                                <th>লাইভ রো</th>
                            </tr>
                        </thead>
                        <tbody>
                            {topHubs.map((hub, idx) => (
                                <tr key={hub.name}>
                                    <td className="font-mono text-xs text-faint">
                                        {idx + 1}
                                    </td>
                                    <td>
                                        <Link
                                            href={`/ofbiz/${hub.domainKey}/${hub.name}`}
                                            className="font-mono font-semibold text-accent hover:underline"
                                        >
                                            {hub.name}
                                        </Link>
                                        <div className="text-[11px] text-muted">
                                            {hub.modelClass}
                                        </div>
                                    </td>
                                    <td>
                                        <Link
                                            href={`/ofbiz/${hub.domainKey}`}
                                            className="ofb-chip"
                                        >
                                            {hub.domainKey}
                                        </Link>
                                    </td>
                                    <td className="font-mono font-semibold">
                                        {hub.incomingFks}
                                    </td>
                                    <td>
                                        <div className="ofb-bar-track">
                                            <div
                                                className="ofb-bar-fill"
                                                style={{
                                                    width: `${Math.max(5, Math.round((hub.incomingFks / maxFks) * 100))}%`,
                                                }}
                                            />
                                        </div>
                                    </td>
                                    <td className="font-mono text-xs">
                                        {hub.outgoingFks}
                                    </td>
                                    <td className="font-mono text-xs text-muted">
                                        {hub.rows.toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {tab === "seed" && (
                <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3.5">
                        <h4 className="mb-2 text-sm font-bold text-fg">
                            Product Stores (
                            <code className="ofb-inline-code">
                                core.product_store
                            </code>
                            )
                        </h4>
                        <div className="space-y-2 text-xs">
                            {liveSnapshots.productStores.map(ps => (
                                <div
                                    key={ps.product_store_id}
                                    className="rounded-lg border border-line bg-[var(--surface)] p-2.5"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-1 font-mono font-semibold text-fg">
                                        <span>
                                            [{ps.product_store_id}]{" "}
                                            {ps.store_name}
                                        </span>
                                        <span className="ofb-chip">
                                            {ps.default_currency_uom_id}
                                        </span>
                                    </div>
                                    <div className="mt-1 text-muted">
                                        Facility: {ps.inventory_facility_id} ·{" "}
                                        {ps.company_name}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3.5">
                        <h4 className="mb-2 text-sm font-bold text-fg">
                            Warehouses &amp; Stores (
                            <code className="ofb-inline-code">
                                core.facility
                            </code>
                            )
                        </h4>
                        <div className="space-y-2 text-xs">
                            {liveSnapshots.facilities.map(f => (
                                <div
                                    key={f.facility_id}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-line bg-[var(--surface)] px-3 py-2"
                                >
                                    <div>
                                        <div className="font-mono font-semibold text-fg">
                                            {f.facility_name}
                                        </div>
                                        <div className="font-mono text-[11px] text-muted">
                                            {f.facility_id} · Owner:{" "}
                                            {f.owner_party_id}
                                        </div>
                                    </div>
                                    <span className="ofb-chip">
                                        {f.facility_type_id}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3.5">
                        <h4 className="mb-2 text-sm font-bold text-fg">
                            Product Types &amp; Virtual-Variant Tree (
                            <code className="ofb-inline-code">core.product</code>
                            )
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                            {liveSnapshots.productTypeCounts.map(pt => (
                                <span key={pt.type} className="ofb-chip">
                                    {pt.type}: {pt.count}
                                </span>
                            ))}
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-muted">
                            লাইভ Virtual → Variant উদাহরণ:{" "}
                            <code className="ofb-inline-code">FA-001</code>{" "}
                            (Virtual: Y) →{" "}
                            <code className="ofb-inline-code">FA-001-30</code>,{" "}
                            <code className="ofb-inline-code">FA-001-50</code>,{" "}
                            <code className="ofb-inline-code">FA-001-O</code>{" "}
                            (Variant: Y)
                        </p>
                    </div>

                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3.5">
                        <h4 className="mb-2 text-sm font-bold text-fg">
                            Order &amp; Invoice State Transitions (
                            <code className="ofb-inline-code">
                                status_valid_change
                            </code>
                            )
                        </h4>
                        <div className="space-y-1.5 text-xs">
                            {liveSnapshots.statusTransitionsSample
                                .slice(0, 6)
                                .map((st, idx) => (
                                    <div
                                        key={`${st.status_id}-${st.status_id_to}-${idx}`}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px]"
                                    >
                                        <span>
                                            {st.status_id} → {st.status_id_to}
                                        </span>
                                        <span className="text-accent">
                                            {st.transition_name}
                                        </span>
                                    </div>
                                ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3.5">
                        <h4 className="mb-2 text-sm font-bold text-fg">
                            GL Account Classes &amp; Transactions (
                            <code className="ofb-inline-code">acctg_trans</code>
                            )
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                            {liveSnapshots.acctgTransCounts.map(a => (
                                <span
                                    key={a.acctg_trans_type_id}
                                    className="ofb-chip"
                                >
                                    {a.acctg_trans_type_id}: {a.count}
                                </span>
                            ))}
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1">
                            {liveSnapshots.glAccountClasses
                                .slice(0, 8)
                                .map(gl => (
                                    <span
                                        key={gl.gl_account_class_id}
                                        className="ofb-chip text-[11px]"
                                    >
                                        {gl.gl_account_class_id}
                                    </span>
                                ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3.5">
                        <h4 className="mb-2 text-sm font-bold text-fg">
                            Security Groups, Geo &amp; UOM Dimensions
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                            {liveSnapshots.securityGroupsSample.map(sg => (
                                <span
                                    key={sg.group_id}
                                    className="ofb-chip ofb-chip--accent"
                                    title={sg.description}
                                >
                                    {sg.group_id}
                                </span>
                            ))}
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {liveSnapshots.geoCounts.slice(0, 5).map(g => (
                                <span key={g.geo_type_id} className="ofb-chip">
                                    GEO {g.geo_type_id}: {g.count}
                                </span>
                            ))}
                            {liveSnapshots.uomCounts.slice(0, 4).map(u => (
                                <span key={u.uom_type_id} className="ofb-chip">
                                    {u.uom_type_id}: {u.count}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
