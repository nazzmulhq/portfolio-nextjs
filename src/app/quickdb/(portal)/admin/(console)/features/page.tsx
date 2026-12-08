import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatNumber } from "@src/components/quickdb-portal/format";
import { featureLabel } from "@src/components/quickdb-portal/PlanCard";
import { CsrfInput, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { FEATURE_DESCRIPTIONS } from "@src/lib/qdb/catalog";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listPlanFeaturesMatrix } from "@src/lib/qdb/services/adminService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feature matrix" };

export default async function AdminFeaturesPage({ searchParams }: PageProps<"/quickdb/admin/features">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.features.manage");
    const [matrix, plans] = await Promise.all([listPlanFeaturesMatrix(), listActivePlans()]);
    const cell = new Map(matrix.map(row => [`${row.plan_code}:${row.feature_key}`, row]));
    const featureKeys = Array.from(
        new Set([...Object.keys(FEATURE_DESCRIPTIONS), ...matrix.map(r => r.feature_key)]),
    ).filter(key => key !== "voice_assistant");

    return (
        <>
            <PageHeader
                title="Feature matrix"
                eyebrow="Admin console"
                description={
                    <>
                        Switch a feature on or off for a whole plan in one click; members on that plan get the change within a minute.
                        Daily limits are edited on each{" "}
                        <Link href="/quickdb/admin/plans" className="qdb-link">
                            plan
                        </Link>
                        .
                    </>
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <Panel flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table qdb-matrix">
                        <thead>
                            <tr>
                                <th>Feature</th>
                                {plans.map(p => (
                                    <th key={p.code}>
                                        <Link href={`/quickdb/admin/plans/${p.id}`} className="qdb-link">
                                            {p.name}
                                        </Link>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {featureKeys.map(key => (
                                <tr key={key}>
                                    <td>
                                        <div className="qdb-cell-main">{featureLabel(key)}</div>
                                        <div className="qdb-cell-sub qdb-data">{key}</div>
                                    </td>
                                    {plans.map(p => {
                                        const row = cell.get(`${p.code}:${key}`);
                                        if (!row) {
                                            return (
                                                <td key={p.code} className="qdb-muted">
                                                    —
                                                </td>
                                            );
                                        }
                                        const on = toBool(row.is_enabled);
                                        return (
                                            <td key={p.code}>
                                                <form
                                                    method="post"
                                                    action={`/api/quickdb/admin/features/${row.id}/toggle`}
                                                    className="qdb-cell-toggle"
                                                >
                                                    <CsrfInput token={session.csrfToken} />
                                                    <button
                                                        type="submit"
                                                        className="qdb-tick"
                                                        data-on={on}
                                                        aria-label={`${featureLabel(key)} on ${p.name}: ${on ? "on, select to turn off" : "off, select to turn on"}`}
                                                    >
                                                        {on ? "On" : "Off"}
                                                    </button>
                                                    {on && row.limit_value !== null && (
                                                        <span className="qdb-hint">{formatNumber(Number(row.limit_value))}/day</span>
                                                    )}
                                                </form>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
