import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import OfbizDomainTables from "@src/components/ofbiz/OfbizDomainTables";
import OfbizMermaidFlow from "@src/components/ofbiz/OfbizMermaidFlow";
import OfbizRichText from "@src/components/ofbiz/OfbizRichText";
import OfbizSidebar from "@src/components/ofbiz/OfbizSidebar";
import {
    OFBIZ_BASE,
    formatBytes,
    getAllDomainKeys,
    getDomainNeighbors,
    getOfbizDomain,
    getOfbizMeta,
    ofbizDomainHref,
    toBnNumber,
} from "@src/lib/ofbiz/content";
import { OFBIZ_DOMAIN_MODULE_MAP } from "@src/lib/ofbiz/official";

export const dynamic = "force-static";
export const dynamicParams = false;

type Params = { domain: string };

export function generateStaticParams() {
    return getAllDomainKeys().map(domain => ({ domain }));
}

export async function generateMetadata({
    params,
}: {
    params: Promise<Params>;
}): Promise<Metadata> {
    const { domain } = await params;
    const data = getOfbizDomain(domain);
    if (!data) return {};
    return {
        title: `${data.titleBn} · Apache OFBiz`,
        description: `${data.englishDomain} (${data.modelFile}): ${data.stats.tables} PostgreSQL tables, ${data.stats.columns} columns, ${data.stats.liveRows} live rows.`,
        alternates: { canonical: ofbizDomainHref(domain) },
    };
}

export default async function OfbizDomainPage({
    params,
}: {
    params: Promise<Params>;
}) {
    const { domain } = await params;
    const data = getOfbizDomain(domain);
    if (!data) notFound();

    const meta = getOfbizMeta();
    const { prev, next } = getDomainNeighbors(domain);
    const officialInfo = OFBIZ_DOMAIN_MODULE_MAP[data.key];

    return (
        <div className="ofb-shell has-sidebar">
            <OfbizSidebar
                domains={meta.domains}
                activeDomainKey={data.key}
                domainTables={data.tableSummaries}
            />

            <main className="ofb-main">
                {/* Breadcrumb */}
                <nav
                    aria-label="Breadcrumb"
                    className="mb-4 flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted"
                >
                    <Link href={OFBIZ_BASE} className="hover:text-fg">
                        OFBiz Overview
                    </Link>
                    <span aria-hidden="true">/</span>
                    <span className="text-fg font-semibold">{data.key}</span>
                </nav>

                {/* Domain Hero */}
                <section className="ofb-hero">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="ofb-chip ofb-chip--accent">
                            ডোমেন {toBnNumber(data.index)} / ১৭
                        </span>
                        <span className="ofb-chip">{data.modelFile}</span>
                        {officialInfo && (
                            <span className="ofb-chip">
                                OFBiz: {officialInfo.officialModule}
                            </span>
                        )}
                    </div>

                    <h1 className="ofb-title mt-3">{data.titleBn}</h1>
                    <p className="mt-1 text-sm font-medium text-accent">
                        {data.englishDomain}
                    </p>
                    <p className="ofb-subtitle">
                        <OfbizRichText
                            text={data.summary}
                            tableToDomain={meta.tableToDomain}
                        />
                    </p>
                    {officialInfo && (
                        <p className="mt-2 text-xs leading-relaxed text-muted">
                            <strong className="text-fg">
                                অফিসিয়াল OFBiz ভূমিকা:
                            </strong>{" "}
                            <OfbizRichText
                                text={officialInfo.notesBn}
                                tableToDomain={meta.tableToDomain}
                            />
                        </p>
                    )}

                    <div className="ofb-kpi-grid">
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(data.stats.tables)} টি
                            </div>
                            <div className="ofb-kpi-lbl">
                                মোট টেবিল (
                                {toBnNumber(data.stats.populatedTables)} টি
                                ডেটাসম্পন্ন)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(
                                    data.stats.columns.toLocaleString(),
                                )}
                            </div>
                            <div className="ofb-kpi-lbl">মোট ফিল্ড / কলাম</div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(
                                    data.stats.liveRows.toLocaleString(),
                                )}
                            </div>
                            <div className="ofb-kpi-lbl">লাইভ PostgreSQL রো</div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {formatBytes(data.stats.totalBytes)}
                            </div>
                            <div className="ofb-kpi-lbl">মোট স্টোরেজ সাইজ</div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(data.stats.fksOut)} → / ←{" "}
                                {toBnNumber(data.stats.fksIn)}
                            </div>
                            <div className="ofb-kpi-lbl">
                                আউটগোয়িং ও ইনকামিং FK
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(data.stats.indexes)}
                            </div>
                            <div className="ofb-kpi-lbl">PostgreSQL ইনডেক্স</div>
                        </div>
                    </div>
                </section>

                {/* Functional Table Clusters */}
                {data.clusters.length > 0 && (
                    <section className="ofb-section">
                        <h2 className="ofb-section-title mb-3">
                            টেবিল ক্লাস্টার ম্যাপ (Functional Clusters)
                        </h2>
                        <div className="grid gap-3 md:grid-cols-2">
                            {data.clusters.map(cluster => (
                                <div key={cluster.label} className="ofb-card">
                                    <h3 className="text-sm font-bold text-fg">
                                        {cluster.label}
                                    </h3>
                                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                                        {cluster.tables.map(tbl => {
                                            const dom =
                                                meta.tableToDomain[tbl] ??
                                                data.key;
                                            return (
                                                <Link
                                                    key={tbl}
                                                    href={`/ofbiz/${dom}/${tbl}`}
                                                    className="ofb-chip"
                                                >
                                                    {tbl}
                                                    {dom !== data.key && (
                                                        <span className="text-faint">
                                                            ({dom})
                                                        </span>
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Workflows & Modeling Decisions */}
                {(data.workflows.length > 0 || data.decisions.length > 0) && (
                    <section className="ofb-section grid gap-4 lg:grid-cols-2">
                        {data.workflows.length > 0 && (
                            <div className="ofb-card space-y-3">
                                <h2 className="text-base font-bold text-fg">
                                    মূল ব্যবসায়িক ওয়ার্কফ্লো ও স্টেট মেশিন
                                </h2>
                                <ul className="space-y-3 text-sm leading-relaxed text-muted">
                                    {data.workflows.map(wf => (
                                        <li
                                            key={wf.title}
                                            className="rounded-lg border border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,transparent)] p-3"
                                        >
                                            <div className="font-semibold text-fg">
                                                {wf.title}
                                            </div>
                                            <div className="mt-1 text-xs leading-relaxed">
                                                <OfbizRichText
                                                    text={wf.detail}
                                                    tableToDomain={
                                                        meta.tableToDomain
                                                    }
                                                />
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {data.decisions.length > 0 && (
                            <div className="ofb-card space-y-3">
                                <h2 className="text-base font-bold text-fg">
                                    ব্যবসায়িক সিদ্ধান্ত ও মডেলিং গাইড
                                </h2>
                                <ul className="space-y-3 text-sm leading-relaxed text-muted">
                                    {data.decisions.map(dec => (
                                        <li
                                            key={dec.title}
                                            className="rounded-lg border border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,transparent)] p-3"
                                        >
                                            <div className="font-semibold text-fg">
                                                {dec.title}
                                            </div>
                                            <div className="mt-1 text-xs leading-relaxed">
                                                <OfbizRichText
                                                    text={dec.detail}
                                                    tableToDomain={
                                                        meta.tableToDomain
                                                    }
                                                />
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </section>
                )}

                {/* Seed Codes + Cross-Domain Note + Diagram Source */}
                {(data.seedCodesRaw || data.importantNote || data.mermaid) && (
                    <section className="ofb-section space-y-4">
                        {data.seedCodesRaw && (
                            <div className="ofb-card space-y-2">
                                <h2 className="text-base font-bold text-fg">
                                    স্ট্যান্ডার্ড OFBiz 24.09 সীড ও স্ট্যাটাস কোড
                                </h2>
                                <p className="text-xs leading-relaxed text-muted">
                                    <OfbizRichText
                                        text={data.seedCodesRaw}
                                        tableToDomain={meta.tableToDomain}
                                    />
                                </p>
                            </div>
                        )}

                        {data.importantNote && (
                            <div className="rounded-xl border border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))] p-4 text-sm leading-relaxed text-fg">
                                <OfbizRichText
                                    text={data.importantNote}
                                    tableToDomain={meta.tableToDomain}
                                />
                            </div>
                        )}

                        {data.mermaid && (
                            <OfbizMermaidFlow
                                mermaid={data.mermaid}
                                tableToDomain={meta.tableToDomain}
                            />
                        )}
                    </section>
                )}

                {/* Domain Tables */}
                <section className="ofb-section" id="tables">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                Table-by-Table Directory
                            </p>
                            <h2 className="ofb-section-title">
                                {data.titleBn}-এর সব{" "}
                                {toBnNumber(data.tables.length)}টি টেবিল
                            </h2>
                        </div>
                    </div>
                    <OfbizDomainTables
                        domainKey={data.key}
                        tables={data.tableSummaries}
                    />
                </section>

                {/* Prev / Next Domain */}
                <nav
                    aria-label="Adjacent domains"
                    className="ofb-section flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6"
                >
                    {prev ? (
                        <Link
                            href={`/ofbiz/${prev.key}`}
                            className="ofb-card text-xs font-semibold hover:border-accent"
                        >
                            ← আগের ডোমেন: {prev.titleBn}
                        </Link>
                    ) : (
                        <span />
                    )}
                    {next && (
                        <Link
                            href={`/ofbiz/${next.key}`}
                            className="ofb-card text-xs font-semibold hover:border-accent"
                        >
                            পরের ডোমেন: {next.titleBn} →
                        </Link>
                    )}
                </nav>
            </main>
        </div>
    );
}
