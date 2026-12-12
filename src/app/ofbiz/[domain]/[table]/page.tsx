import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import OfbizCodeTabs from "@src/components/ofbiz/OfbizCodeTabs";
import OfbizFieldTable from "@src/components/ofbiz/OfbizFieldTable";
import OfbizRichText from "@src/components/ofbiz/OfbizRichText";
import OfbizSidebar from "@src/components/ofbiz/OfbizSidebar";
import {
    OFBIZ_BASE,
    formatBytes,
    getAllTableParams,
    getOfbizDomain,
    getOfbizMeta,
    getOfbizTable,
    getTableNeighbors,
    ofbizDomainHref,
    ofbizTableHref,
    toBnNumber,
} from "@src/lib/ofbiz/content";

export const dynamic = "force-static";
export const dynamicParams = false;

type Params = { domain: string; table: string };

export function generateStaticParams() {
    return getAllTableParams();
}

export async function generateMetadata({
    params,
}: {
    params: Promise<Params>;
}): Promise<Metadata> {
    const { domain, table } = await params;
    const t = getOfbizTable(domain, table);
    if (!t) return {};
    return {
        title: `${t.name} (${t.modelClass}) · OFBiz ${domain}`,
        description: t.purpose,
        alternates: { canonical: ofbizTableHref(domain, table) },
    };
}

export default async function OfbizTablePage({
    params,
}: {
    params: Promise<Params>;
}) {
    const { domain, table } = await params;
    const domainData = getOfbizDomain(domain);
    const tbl = getOfbizTable(domain, table);
    if (!domainData || !tbl) notFound();

    const meta = getOfbizMeta();
    const { prev, next } = getTableNeighbors(domain, table);

    return (
        <div className="ofb-shell has-sidebar">
            <OfbizSidebar
                domains={meta.domains}
                activeDomainKey={domainData.key}
                activeTableName={tbl.name}
                domainTables={domainData.tableSummaries}
            />

            <main className="ofb-main">
                {/* Breadcrumb */}
                <nav
                    aria-label="Breadcrumb"
                    className="mb-4 flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted"
                >
                    <Link href={OFBIZ_BASE} className="hover:text-fg">
                        OFBiz
                    </Link>
                    <span aria-hidden="true">/</span>
                    <Link href={ofbizDomainHref(domain)} className="hover:text-fg">
                        {domainData.key}
                    </Link>
                    <span aria-hidden="true">/</span>
                    <span className="font-semibold text-fg">{tbl.name}</span>
                </nav>

                {/* Table Hero */}
                <section className="ofb-hero">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="ofb-chip ofb-chip--accent">
                            টেবিল #{toBnNumber(tbl.num)} · {tbl.modelClass}
                        </span>
                        <span className="ofb-chip">schema: core</span>
                        <span className="ofb-chip">
                            {tbl.classificationShort}
                        </span>
                    </div>

                    <h1 className="ofb-title mt-3 font-mono">{tbl.name}</h1>

                    <p className="ofb-subtitle">
                        <OfbizRichText
                            text={tbl.purpose}
                            tableToDomain={meta.tableToDomain}
                        />
                    </p>

                    <div className="ofb-kpi-grid">
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(tbl.live.rows.toLocaleString())}
                            </div>
                            <div className="ofb-kpi-lbl">লাইভ PostgreSQL রো</div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {tbl.live.prettySize}
                            </div>
                            <div className="ofb-kpi-lbl">
                                টেবিল {formatBytes(tbl.live.tableBytes)} ·
                                ইনডেক্স {formatBytes(tbl.live.indexBytes)}
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(tbl.live.columnCount)} টি
                            </div>
                            <div className="ofb-kpi-lbl">মোট ফিল্ড / কলাম</div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(tbl.live.fksOutCount)} টি
                            </div>
                            <div className="ofb-kpi-lbl">
                                আপস্ট্রিম প্যারেন্ট (Outgoing FK)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(tbl.live.fksInCount)} টি
                            </div>
                            <div className="ofb-kpi-lbl">
                                ডাউনস্ট্রিম চাইল্ড (Incoming FK)
                            </div>
                        </div>
                        <div className="ofb-kpi">
                            <div className="ofb-kpi-val">
                                {toBnNumber(tbl.live.indexCount)} টি
                            </div>
                            <div className="ofb-kpi-lbl">PostgreSQL ইনডেক্স</div>
                        </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
                        <span className="ofb-chip">
                            PK: {tbl.live.pkCols.join(", ") || "—"}
                        </span>
                        {tbl.lifecycle && (
                            <span className="ofb-chip">{tbl.lifecycle}</span>
                        )}
                    </div>
                </section>

                {/* Why Needed + Use Cases + Architecture Note */}
                <section className="ofb-section grid gap-4 lg:grid-cols-2">
                    <div className="ofb-card space-y-2.5">
                        <h2 className="text-base font-bold text-fg">
                            কেন এই টেবিলটি দরকার (Problem Solved)
                        </h2>
                        <p className="text-sm leading-relaxed text-muted">
                            <OfbizRichText
                                text={tbl.whyNeeded}
                                tableToDomain={meta.tableToDomain}
                            />
                        </p>
                        {tbl.archNote && (
                            <div className="mt-2 rounded-lg border border-line bg-[color-mix(in_srgb,var(--surface-2)_60%,transparent)] p-3 text-xs leading-relaxed text-muted">
                                <strong className="text-fg">
                                    আর্কিটেকচারাল নোট:
                                </strong>{" "}
                                <OfbizRichText
                                    text={tbl.archNote}
                                    tableToDomain={meta.tableToDomain}
                                />
                            </div>
                        )}
                    </div>

                    <div className="ofb-card space-y-2.5">
                        <h2 className="text-base font-bold text-fg">
                            বাস্তব ব্যবহারের ক্ষেত্রসমূহ (Business Use Cases)
                        </h2>
                        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted">
                            {tbl.useCases.map(uc => (
                                <li key={uc}>
                                    <OfbizRichText
                                        text={uc}
                                        tableToDomain={meta.tableToDomain}
                                    />
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                {/* Complete Untruncated PostgreSQL Foreign Key Graph */}
                <section className="ofb-section grid gap-4 lg:grid-cols-2">
                    <div className="ofb-card space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-base font-bold text-fg">
                                আপস্ট্রিম প্যারেন্টস — Outgoing FKs (
                                {tbl.fksOut.length})
                            </h2>
                            <span className="ofb-chip">Live PG Constraints</span>
                        </div>
                        {tbl.fksOut.length === 0 ? (
                            <p className="text-xs text-muted">
                                কোনো আউটগোয়িং ফরেন কি নেই (স্বতন্ত্র/রুট টেবিল)।
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {tbl.fksOut.map(fk => (
                                    <div
                                        key={fk.name}
                                        className="rounded-lg border border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,transparent)] p-2.5 text-xs"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-1">
                                            <span className="font-mono font-semibold text-fg">
                                                ({fk.cols.join(", ")}) →{" "}
                                                <Link
                                                    href={`/ofbiz/${fk.refDomain}/${fk.refTable}`}
                                                    className="text-accent hover:underline"
                                                >
                                                    {fk.refTable}
                                                </Link>
                                                ({fk.refCols.join(", ")})
                                            </span>
                                            <span className="ofb-chip">
                                                {fk.refDomain}
                                            </span>
                                        </div>
                                        <div className="mt-1 font-mono text-[11px] text-muted">
                                            {fk.name} · ON DELETE {fk.onDelete}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="ofb-card space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-base font-bold text-fg">
                                ডাউনস্ট্রিম চাইল্ডস — Incoming Refs (
                                {tbl.fksIn.length})
                            </h2>
                            <span className="ofb-chip">সকল চাইল্ড টেবিল</span>
                        </div>
                        {tbl.fksIn.length === 0 ? (
                            <p className="text-xs text-muted">
                                কোনো ডাউনস্ট্রিম টেবিল এই টেবিলকে রেফারেন্স করে
                                না (লিফ/ব্রিজ টেবিল)।
                            </p>
                        ) : (
                            <div className="flex max-h-80 flex-wrap gap-1.5 overflow-y-auto pr-1">
                                {tbl.fksIn.map((fk, idx) => (
                                    <Link
                                        key={`${fk.name}-${idx}`}
                                        href={`/ofbiz/${fk.fromDomain}/${fk.fromTable}`}
                                        className="ofb-chip"
                                        title={`${fk.fromTable}(${fk.fromCols.join(", ")}) → (${fk.refCols.join(", ")})`}
                                    >
                                        <span>{fk.fromTable}</span>
                                        <span className="text-faint">
                                            .{fk.fromCols.join(",")}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </section>

                {/* PostgreSQL Indexes + SQL / SQLAlchemy Code */}
                <section className="ofb-section space-y-4">
                    <div className="ofb-card space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-base font-bold text-fg">
                                PostgreSQL প্রাইমারি কি ও ইনডেক্সসমূহ (
                                {tbl.indexes.length})
                            </h2>
                            {tbl.live.pkName && (
                                <span className="ofb-chip ofb-chip--accent">
                                    PK: {tbl.live.pkName}
                                </span>
                            )}
                        </div>
                        <div className="ofb-table-wrap">
                            <table className="ofb-table">
                                <thead>
                                    <tr>
                                        <th>ইনডেক্স নাম</th>
                                        <th>কলাম</th>
                                        <th>মেথড</th>
                                        <th>SQL DDL</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tbl.indexes.map(ix => (
                                        <tr key={ix.name}>
                                            <td className="font-mono text-xs font-semibold">
                                                {ix.name}
                                            </td>
                                            <td className="font-mono text-xs text-accent">
                                                {ix.cols.join(", ")}
                                            </td>
                                            <td className="font-mono text-xs">
                                                {ix.method}
                                                {ix.unique ? " (UNIQUE)" : ""}
                                            </td>
                                            <td className="font-mono text-[11px] text-muted">
                                                {ix.definition}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <OfbizCodeTabs
                        tableName={tbl.name}
                        modelClass={tbl.modelClass}
                        pkCols={tbl.live.pkCols}
                        fields={tbl.fields}
                        fksOut={tbl.fksOut}
                    />
                </section>

                {/* Complete Field Dictionary */}
                <section className="ofb-section" id="fields">
                    <div className="ofb-section-head">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-wider text-accent">
                                Field-by-Field Data Dictionary
                            </p>
                            <h2 className="ofb-section-title">
                                সব {toBnNumber(tbl.fields.length)}টি ফিল্ডের
                                বিস্তারিত ব্যাখ্যা
                            </h2>
                        </div>
                    </div>
                    <OfbizFieldTable fields={tbl.fields} />
                </section>

                {/* Prev / Next Table */}
                <nav
                    aria-label="Adjacent tables"
                    className="ofb-section flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6"
                >
                    {prev ? (
                        <Link
                            href={`/ofbiz/${domain}/${prev.name}`}
                            className="ofb-card font-mono text-xs font-semibold hover:border-accent"
                        >
                            ← #{prev.num} {prev.name}
                        </Link>
                    ) : (
                        <span />
                    )}
                    {next && (
                        <Link
                            href={`/ofbiz/${domain}/${next.name}`}
                            className="ofb-card font-mono text-xs font-semibold hover:border-accent"
                        >
                            #{next.num} {next.name} →
                        </Link>
                    )}
                </nav>
            </main>
        </div>
    );
}
