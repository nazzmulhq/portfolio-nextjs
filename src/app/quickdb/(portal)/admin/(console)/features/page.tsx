import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { gateSummary } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import { CsrfInput, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { EXTENSION_TOOLS, TOOL_CATEGORIES } from "@src/lib/qdb/catalog";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { getPlatformPolicy } from "@src/lib/qdb/services/platformPolicyService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feature matrix" };

export default async function AdminFeaturesPage({ searchParams }: PageProps<"/quickdb/admin/features">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.features.manage");
    const [plans, policy] = await Promise.all([listActivePlans(), getPlatformPolicy()]);
    const cells = new Map(plans.map(p => [p.id, new Map(p.features.map(f => [f.featureKey, f]))]));
    const included = (planId: string) =>
        EXTENSION_TOOLS.filter(t => cells.get(planId)?.get(t.key)?.enabled).length;

    return (
        <>
            <PageHeader
                title="Feature matrix"
                description={
                    <>
                        Every QuickDB tool for every active plan. Select a cell to add the tool to the plan or take it
                        out; members on that plan get the change the next time the extension checks in, within two
                        minutes. Dates and minimum versions are set on each{" "}
                        <Link href="/quickdb/admin/plans" className="qdb-link">
                            plan
                        </Link>
                        .
                    </>
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            {policy.planMode === "login_only" && (
                <div className="qdb-alert qdb-alert-info" role="note">
                    <Icon name="alert" />
                    <span>
                        Access is set to <strong>Login only</strong>: every signed-in member gets every tool, and this
                        matrix takes effect once you switch to a plan mode on{" "}
                        <Link href="/quickdb/admin/access" className="qdb-link">
                            Access &amp; sign-in
                        </Link>
                        .
                    </span>
                </div>
            )}

            <Panel flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table qdb-matrix">
                        <thead>
                            <tr>
                                <th scope="col">Tool</th>
                                {plans.map(p => (
                                    <th key={p.id} scope="col">
                                        <Link href={`/quickdb/admin/plans/${p.id}`} className="qdb-link">
                                            {p.name}
                                        </Link>
                                        <div className="qdb-cell-sub">
                                            {included(p.id)} of {EXTENSION_TOOLS.length}
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        {TOOL_CATEGORIES.map(category => {
                            const tools = EXTENSION_TOOLS.filter(t => t.category === category);
                            return (
                                <tbody key={category}>
                                    <tr className="qdb-table-group">
                                        <th scope="colgroup" colSpan={plans.length + 1}>
                                            {category} <span className="qdb-hint">{tools.length} tools</span>
                                        </th>
                                    </tr>
                                    {tools.map(tool => (
                                        <tr key={tool.key} id={`tool-${tool.key}`}>
                                            <th scope="row">
                                                <div className="qdb-cell-main">{tool.name}</div>
                                                <div className="qdb-cell-sub">{tool.description}</div>
                                            </th>
                                            {plans.map(p => {
                                                const feature = cells.get(p.id)?.get(tool.key);
                                                const on = Boolean(feature?.enabled);
                                                const gate = on ? gateSummary(feature) : "";
                                                return (
                                                    <td key={p.id}>
                                                        <form method="post" action="/api/quickdb/admin/features" className="qdb-cell-toggle">
                                                            <CsrfInput token={session.csrfToken} />
                                                            <input type="hidden" name="plan_id" value={p.id} />
                                                            <input type="hidden" name="feature_key" value={tool.key} />
                                                            {!on && <input type="hidden" name="enabled" value="on" />}
                                                            <button
                                                                type="submit"
                                                                className="qdb-tick"
                                                                data-on={on}
                                                                aria-label={`${tool.name} on ${p.name}: ${on ? "included, select to remove" : "not included, select to add"}`}
                                                            >
                                                                {on ? "On" : "Off"}
                                                            </button>
                                                            {gate && <span className="qdb-hint">{gate}</span>}
                                                        </form>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            );
                        })}
                    </table>
                </div>
            </Panel>
        </>
    );
}
