"use client";

import Link from "next/link";
import { useState } from "react";
import {
    OFBIZ_ENGINE_PILLARS,
    OFBIZ_GRADLE_QUICKSTART,
    OFBIZ_OFFICIAL_MODULES,
    OFBIZ_OFFICIAL_RESOURCES,
    OFBIZ_RELEASE_2409_HIGHLIGHTS,
    OFBIZ_WEBAPP_MOUNTS,
} from "@src/lib/ofbiz/official";
import OfbizRichText from "./OfbizRichText";

type OfficialTab = "framework" | "modules" | "webapps" | "release";

export default function OfbizOfficialOverview({
    domainTitles,
    tableToDomain,
}: {
    domainTitles: Record<string, string>;
    tableToDomain: Record<string, string>;
}) {
    const [tab, setTab] = useState<OfficialTab>("framework");
    const [copiedCli, setCopiedCli] = useState(false);

    const copyCli = async () => {
        try {
            await navigator.clipboard.writeText(OFBIZ_GRADLE_QUICKSTART);
            setCopiedCli(true);
            setTimeout(() => setCopiedCli(false), 1500);
        } catch {
            /* ignore */
        }
    };

    return (
        <div className="ofb-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                    className="ofb-tabs"
                    role="tablist"
                    aria-label="Apache OFBiz Official Details"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "framework"}
                        className={`ofb-tab-btn${tab === "framework" ? " is-active" : ""}`}
                        onClick={() => setTab("framework")}
                    >
                        ৪-স্তর ফ্রেমওয়ার্ক ও রিকোয়েস্ট ফ্লো
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "modules"}
                        className={`ofb-tab-btn${tab === "modules" ? " is-active" : ""}`}
                        onClick={() => setTab("modules")}
                    >
                        অফিসিয়াল মডিউল ↔ ১৭টি ডোমেন ম্যাপ
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "webapps"}
                        className={`ofb-tab-btn${tab === "webapps" ? " is-active" : ""}`}
                        onClick={() => setTab("webapps")}
                    >
                        WebApps, WebTools ও Gradle CLI
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "release"}
                        className={`ofb-tab-btn${tab === "release" ? " is-active" : ""}`}
                        onClick={() => setTab("release")}
                    >
                        OFBiz 24.09 স্পেক ও রিসোর্স
                    </button>
                </div>

                <a
                    href="https://ofbiz.apache.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ofb-chip ofb-chip--accent"
                >
                    ofbiz.apache.org ↗
                </a>
            </div>

            {tab === "framework" && (
                <div className="space-y-4">
                    <div className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_65%,transparent)] p-3.5 text-xs leading-relaxed text-muted">
                        <strong className="text-fg">
                            HTTP রিকোয়েস্ট প্রসেসিং লাইফসাইকেল:
                        </strong>{" "}
                        <span className="inline-flex flex-wrap items-center gap-1 font-mono text-[11px] text-fg">
                            <span className="ofb-chip">Client HTTP</span> →{" "}
                            <span className="ofb-chip">controller.xml</span> →{" "}
                            <span className="ofb-chip">Service + SECA</span> →{" "}
                            <span className="ofb-chip">
                                Entity Engine (PostgreSQL)
                            </span>{" "}
                            → <span className="ofb-chip">Widget / FTL</span>
                        </span>
                        <div className="mt-2">
                            Apache OFBiz-এর ডাটা মডেল Len Silverston-এর বিখ্যাত{" "}
                            <em>&ldquo;The Data Model Resource Book&rdquo;</em>{" "}
                            থেকে অনুপ্রাণিত। নিচে ৪টি মূল লেয়ার ও আমাদের{" "}
                            <strong>FastAPI + SQLAlchemy 2.0</strong> প্রতিরূপ:
                        </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                        {OFBIZ_ENGINE_PILLARS.map(p => (
                            <article
                                key={p.id}
                                className="space-y-2.5 rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_50%,transparent)] p-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="ofb-chip ofb-chip--accent">
                                        Layer {p.step}
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                        {p.keyFiles.map(f => (
                                            <span
                                                key={f}
                                                className="ofb-chip text-[11px]"
                                            >
                                                {f}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <h3 className="text-sm font-bold text-fg">
                                    {p.name}
                                </h3>

                                <p className="text-xs leading-relaxed text-muted">
                                    <OfbizRichText
                                        text={p.summaryBn}
                                        tableToDomain={tableToDomain}
                                    />
                                </p>

                                <div className="space-y-1 border-t border-line pt-2 text-[11px]">
                                    <div>
                                        <span className="font-mono font-semibold text-fg">
                                            OFBiz 24.09:
                                        </span>{" "}
                                        <span className="text-muted">
                                            {p.ofbizTech}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="font-mono font-semibold text-accent">
                                            FastAPI / SA 2.0:
                                        </span>{" "}
                                        <span className="text-muted">
                                            {p.fastapiEquivalent}
                                        </span>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            )}

            {tab === "modules" && (
                <div className="grid gap-3 sm:grid-cols-2">
                    {OFBIZ_OFFICIAL_MODULES.map(mod => (
                        <article
                            key={mod.code}
                            className="flex flex-col gap-2.5 rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_50%,transparent)] p-4"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="ofb-chip ofb-chip--accent">
                                    {mod.code}
                                </span>
                                <span className="font-mono text-[11px] text-faint">
                                    {mod.domainKeys.length} টি ডোমেন
                                </span>
                            </div>

                            <div>
                                <h3 className="text-sm font-bold text-fg">
                                    {mod.nameBn}
                                </h3>
                                <p className="font-mono text-[11px] text-muted">
                                    {mod.name}
                                </p>
                            </div>

                            <p className="text-xs leading-relaxed text-muted">
                                {mod.capabilitiesBn}
                            </p>

                            <div className="mt-auto flex flex-wrap gap-1.5 border-t border-line pt-2.5">
                                {mod.domainKeys.map(dk => (
                                    <Link
                                        key={dk}
                                        href={`/ofbiz/${dk}`}
                                        className="ofb-chip"
                                    >
                                        <span>{dk}.py</span>
                                        <span className="text-faint">
                                            ·{" "}
                                            {(domainTitles[dk] || dk)
                                                .split("(")[0]
                                                .trim()}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {tab === "webapps" && (
                <div className="space-y-4">
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        {OFBIZ_WEBAPP_MOUNTS.map(app => (
                            <Link
                                key={app.mount}
                                href={`/ofbiz/${app.domainKey}`}
                                className="rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_50%,transparent)] p-3.5 transition-colors hover:border-accent"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <code className="font-mono text-xs font-bold text-accent">
                                        {app.mount}
                                    </code>
                                    <span className="ofb-chip">
                                        {app.domainKey}
                                    </span>
                                </div>
                                <div className="mt-1.5 text-xs font-bold text-fg">
                                    {app.title}
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                    {app.roleBn}
                                </p>
                            </Link>
                        ))}
                    </div>

                    <div className="space-y-2 rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,transparent)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-fg">
                                Gradle CLI ও সার্ভার কুইকস্টার্ট (OFBiz 24.09)
                            </h3>
                            <button
                                type="button"
                                onClick={copyCli}
                                className="ofb-tab-btn text-xs"
                            >
                                {copiedCli ? "✓ কপি হয়েছে" : "CLI কপি করুন"}
                            </button>
                        </div>
                        <pre className="ofb-code-block">
                            {OFBIZ_GRADLE_QUICKSTART}
                        </pre>
                    </div>
                </div>
            )}

            {tab === "release" && (
                <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-2.5 rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,transparent)] p-4">
                        <h3 className="text-sm font-bold text-fg">
                            Apache OFBiz 24.09 টেকনিক্যাল স্পেসিফিকেশন
                        </h3>
                        <div className="space-y-2">
                            {OFBIZ_RELEASE_2409_HIGHLIGHTS.map(item => (
                                <div
                                    key={item.label}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-[var(--surface)] px-3 py-2 text-xs"
                                >
                                    <span className="font-medium text-muted">
                                        {item.label}
                                    </span>
                                    <span className="font-mono font-semibold text-fg">
                                        {item.value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2.5 rounded-xl border border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,transparent)] p-4">
                        <h3 className="text-sm font-bold text-fg">
                            অফিসিয়াল ডকুমেন্টেশন ও কমিউনিটি লিংক
                        </h3>
                        <div className="space-y-2">
                            {OFBIZ_OFFICIAL_RESOURCES.map(res => (
                                <a
                                    key={res.url}
                                    href={res.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block rounded-lg border border-line bg-[var(--surface)] px-3 py-2.5 transition-colors hover:border-accent"
                                >
                                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-accent">
                                        <span>{res.label}</span>
                                        <span>↗</span>
                                    </div>
                                    <p className="mt-1 text-xs text-muted">
                                        {res.noteBn}
                                    </p>
                                </a>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
