import Link from "next/link";
import type { OfbizDomainMeta, OfbizTableSummary } from "@src/lib/ofbiz/types";

export default function OfbizSidebar({
    domains,
    activeDomainKey,
    activeTableName,
    domainTables,
}: {
    domains: OfbizDomainMeta[];
    activeDomainKey?: string;
    activeTableName?: string;
    domainTables?: OfbizTableSummary[];
}) {
    return (
        <aside className="ofb-sidebar" aria-label="OFBiz Domain Directory">
            <div className="ofb-side-box space-y-4">
                <div>
                    <Link
                        href="/ofbiz"
                        className={`ofb-side-link${!activeDomainKey ? " is-current" : ""}`}
                    >
                        <span>ওভারভিউ ও লাইভ DB</span>
                        <span className="ofb-side-count">860</span>
                    </Link>
                </div>

                <div>
                    <p className="mb-1.5 px-1.5 font-mono text-[11px] uppercase tracking-wider text-faint">
                        ১৭টি ডোমেন (Domains)
                    </p>
                    <nav className="space-y-0.5">
                        {domains.map(d => {
                            const current = d.key === activeDomainKey;
                            return (
                                <Link
                                    key={d.key}
                                    href={`/ofbiz/${d.key}`}
                                    className={`ofb-side-link${current ? " is-current" : ""}`}
                                    aria-current={current ? "true" : undefined}
                                >
                                    <span className="truncate">
                                        {d.index}.{" "}
                                        {d.titleBn.split("(")[0].trim()}
                                    </span>
                                    <span className="ofb-side-count">
                                        {d.tableCount}
                                    </span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {activeDomainKey && domainTables && domainTables.length > 0 && (
                    <div>
                        <p className="mb-1.5 px-1.5 font-mono text-[11px] uppercase tracking-wider text-faint">
                            এই ডোমেনের টেবিলসমূহ ({domainTables.length})
                        </p>
                        <nav className="max-h-72 space-y-0.5 overflow-y-auto pr-1">
                            {domainTables.map(t => {
                                const current = t.name === activeTableName;
                                return (
                                    <Link
                                        key={t.name}
                                        href={`/ofbiz/${activeDomainKey}/${t.name}`}
                                        className={`ofb-side-link${current ? " is-current" : ""}`}
                                        aria-current={
                                            current ? "page" : undefined
                                        }
                                    >
                                        <span className="truncate font-mono text-[11.5px]">
                                            {t.num}. {t.name}
                                        </span>
                                        {t.rows > 0 && (
                                            <span className="ofb-side-count">
                                                {t.rows}
                                            </span>
                                        )}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                )}
            </div>
        </aside>
    );
}
