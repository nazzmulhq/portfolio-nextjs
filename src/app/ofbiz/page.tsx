import type { Metadata } from "next";
import Link from "next/link";
import OfbizBlueprints from "@src/components/ofbiz/OfbizBlueprints";
import OfbizLiveInsights from "@src/components/ofbiz/OfbizLiveInsights";
import OfbizMasterDirectory from "@src/components/ofbiz/OfbizMasterDirectory";
import OfbizOfficialOverview from "@src/components/ofbiz/OfbizOfficialOverview";
import OfbizSidebar from "@src/components/ofbiz/OfbizSidebar";
import {
    OFBIZ_BASE,
    formatBytes,
    getOfbizMeta,
    toBnNumber,
} from "@src/lib/ofbiz/content";

export const dynamic = "force-static";

const description =
    "Complete Apache OFBiz 24.09 & FastAPI/SQLAlchemy 2.0 domain architecture and data dictionary in Bangla: all 17 domains, 860 PostgreSQL tables, 9,061 columns, 1,955 foreign keys, 4,569 indexes, and live seed analytics.";

export const metadata: Metadata = {
    title: "Apache OFBiz — ৮৬০ টেবিল ও আর্কিটেকচার গাইড",
    description,
    alternates: { canonical: OFBIZ_BASE },
    openGraph: {
        title: "Apache OFBiz Architecture & Data Dictionary (860 Tables)",
        description,
        url: OFBIZ_BASE,
        type: "website",
        locale: "bn_BD",
        images: [{ url: "/images/person.png" }],
    },
};

export default function OfbizOverviewPage() {
    const meta = getOfbizMeta();
    const { summary, domains, blueprints, topPopulated, topHubs, liveSnapshots } =
        meta;
    const domainTitles = Object.fromEntries(
        domains.map(d => [d.key, d.titleBn]),
    );

    return (
        <div className="ofb-shell has-sidebar">
            <OfbizSidebar domains={domains} />

            <main className="ofb-main">
                {/* Hero + Live PostgreSQL Telemetry Strip */}
                <section className="ofb-hero">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="ofb-chip ofb-chip--accent">
                            Apache OFBiz 24.09 · FastAPI &amp; SQLAlchemy 2.0
                        </span>
                        <span className="ofb-chip">
                            Live PostgreSQL · schema: core
                        </span>
                    </div>

                    <h1 className="ofb-title mt-3">
                        সম্পূর্ণ ৮৬০টি টেবিল, ১৭টি ডোমেন ও ৯,০৬১টি ফিল্ডের{" "}
                        <span className="text-gradient">
                            গভীর আর্কিটেকচার গাইড
                        </span>
                    </h1>

                    <p className="ofb-subtitle">
                        PostgreSQL (<code>ofbiz</code> / <code>core</code>{" "}
                        স্কিমা) থেকে QuickDB MCP দিয়ে সরাসরি পড়া লাইভ টেবিল
                        পরিসংখ্যান, ১,৯৫৫টি সম্পূর্ণ ফরেন কি রিলেশনশিপ, ৪,৫৬৯টি
                        ইনডেক্স, ৫টি এন্ড-টু-এন্ড এন্টারপ্রাইজ বিজনেস ফ্লো এবং
                        প্রতিটি টেবিল ও কলামের বিস্তারিত বাংলা ব্যাখ্যা।
                    </p>

                    <div className="ofb-kpi-grid">
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(domains.length)} টি
                            </div>
                            <div className="ofb-kpi-lbl">
                                ডোমেন মডেল (<code>app/models/*.py</code>)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(summary.totalTables)} টি
                            </div>
                            <div className="ofb-kpi-lbl">
                                মোট টেবিল ({toBnNumber(summary.populatedTables)} টি
                                ডেটাসম্পন্ন)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(summary.totalColumns.toLocaleString())}
                            </div>
                            <div className="ofb-kpi-lbl">
                                মোট কলাম ({toBnNumber(summary.uniqueColumnNames)}{" "}
                                ইউনিক নাম)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(
                                    summary.totalForeignKeys.toLocaleString(),
                                )}
                            </div>
                            <div className="ofb-kpi-lbl">
                                ফরেন কি (সম্পূর্ণ আপস্ট্রিম/ডাউনস্ট্রিম গ্রাফ)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(summary.totalIndexes.toLocaleString())}
                            </div>
                            <div className="ofb-kpi-lbl">
                                PostgreSQL B-tree / PK ইনডেক্স
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(
                                    summary.totalLiveRows.toLocaleString(),
                                )}
                            </div>
                            <div className="ofb-kpi-lbl">
                                লাইভ সীড রো · {summary.totalMb} MB
                            </div>
                        </div>
                    </div>
                </section>

                {/* Official ofbiz.apache.org Platform & 24.09 Architecture */}
                <section className="ofb-section" id="official-architecture">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                ofbiz.apache.org · Core Platform Architecture
                            </p>
                            <h2 className="ofb-section-title">
                                Apache OFBiz 24.09 ফ্রেমওয়ার্ক, ইঞ্জিন ও মডিউলসমূহ
                            </h2>
                        </div>
                    </div>
                    <OfbizOfficialOverview
                        domainTitles={domainTitles}
                        tableToDomain={meta.tableToDomain}
                    />
                </section>

                {/* Section 0: 5 End-to-End Enterprise Business Flows */}
                <section className="ofb-section" id="blueprints">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                Section 0 · End-to-End ERP Blueprints
                            </p>
                            <h2 className="ofb-section-title">
                                ৫টি এন্ড-টু-এন্ড এন্টারপ্রাইজ বিজনেস ফ্লো
                            </h2>
                        </div>
                        <span className="text-xs text-muted">
                            যেকোনো টেবিলে ক্লিক করে সরাসরি এর স্কিমা দেখুন
                        </span>
                    </div>
                    <OfbizBlueprints
                        blueprints={blueprints}
                        tableToDomain={meta.tableToDomain}
                    />
                </section>

                {/* Live PostgreSQL QuickDB MCP Analytics */}
                <section className="ofb-section" id="live-insights">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                QuickDB MCP · Live PostgreSQL Telemetry
                            </p>
                            <h2 className="ofb-section-title">
                                লাইভ ডাটাবেজ বিশ্লেষণ, হাব টেবিল ও সীড ডেটা
                            </h2>
                        </div>
                    </div>
                    <OfbizLiveInsights
                        topPopulated={topPopulated}
                        topHubs={topHubs}
                        liveSnapshots={liveSnapshots}
                    />
                </section>

                {/* 17 Domain Cards */}
                <section className="ofb-section" id="domains">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                Domain Architecture Directory
                            </p>
                            <h2 className="ofb-section-title">
                                ১৭টি ডোমেন ও মডিউলসমূহ
                            </h2>
                        </div>
                    </div>

                    <div className="ofb-domain-grid">
                        {domains.map(d => (
                            <article key={d.key} className="ofb-domain-card">
                                <div className="flex items-start justify-between gap-2">
                                    <span className="ofb-chip ofb-chip--accent">
                                        ডোমেন {toBnNumber(d.index)} · {d.modelFile}
                                    </span>
                                    <span className="ofb-chip">
                                        {d.tableCount} tables
                                    </span>
                                </div>

                                <div>
                                    <h3 className="text-base font-bold leading-snug text-fg">
                                        <Link
                                            href={`/ofbiz/${d.key}`}
                                            className="hover:text-accent"
                                        >
                                            {d.titleBn}
                                        </Link>
                                    </h3>
                                    <p className="mt-1 text-xs font-medium text-muted">
                                        {d.englishDomain}
                                    </p>
                                </div>

                                <p className="line-clamp-3 text-xs leading-relaxed text-muted">
                                    {d.summary}
                                </p>

                                <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-muted">
                                    <span className="ofb-chip">
                                        {d.columnCount} cols
                                    </span>
                                    <span className="ofb-chip">
                                        {d.liveRows.toLocaleString()} rows (
                                        {d.populatedTables}/{d.tableCount})
                                    </span>
                                    <span className="ofb-chip">
                                        {formatBytes(d.totalBytes)}
                                    </span>
                                </div>

                                <div className="mt-auto space-y-2 border-t border-line pt-2.5">
                                    <div className="flex flex-wrap gap-1">
                                        {d.topTables.map(t => (
                                            <Link
                                                key={t.name}
                                                href={`/ofbiz/${d.key}/${t.name}`}
                                                className="ofb-chip"
                                                title={`${t.rows} rows · ${t.fksInCount} child FKs`}
                                            >
                                                {t.name}
                                            </Link>
                                        ))}
                                    </div>
                                    <Link
                                        href={`/ofbiz/${d.key}`}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                                    >
                                        সম্পূর্ণ ডোমেন ও {toBnNumber(d.tableCount)}টি
                                        টেবিল দেখুন →
                                    </Link>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>

                {/* All 860 Tables Searchable Directory */}
                <section className="ofb-section" id="all-tables">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                Complete Master Data Dictionary
                            </p>
                            <h2 className="ofb-section-title">
                                সব ৮৬০টি টেবিল এক্সপ্লোরার
                            </h2>
                        </div>
                    </div>
                    <OfbizMasterDirectory
                        domains={domains}
                        entries={meta.searchIndex}
                    />
                </section>
            </main>
        </div>
    );
}
