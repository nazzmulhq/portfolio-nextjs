import type { Metadata } from "next";
import Link from "next/link";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatMoney, formatNumber } from "@src/components/quickdb-portal/format";
import { Badge, CsrfInput, EmptyRow, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { EXTENSION_TOOLS, PLAN_PERMISSIONS } from "@src/lib/qdb/catalog";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listPlansForAdmin } from "@src/lib/qdb/services/planCatalogService";
import { PLAN_MODE_META } from "@src/lib/qdb/services/platformPolicyService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Plans" };

const TOOL_KEYS = new Set(EXTENSION_TOOLS.map(t => t.key));
const ACTION_KEYS = new Set(PLAN_PERMISSIONS.map(p => p.key));

export default async function AdminPlansPage({ searchParams }: PageProps<"/quickdb/admin/plans">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.subscriptions.manage");
    const [plans, policy] = await Promise.all([listPlansForAdmin(), getPortalPolicy()]);
    const active = plans.filter(p => p.isActive);
    const archived = plans.filter(p => !p.isActive);

    const rows = (list: typeof plans) =>
        list.map(p => (
            <tr key={p.id}>
                <td>
                    <div className="qdb-cell-main">
                        <Link href={`/quickdb/admin/plans/${p.id}`} className="qdb-link">
                            {p.name}
                        </Link>
                    </div>
                    <div className="qdb-cell-sub qdb-data">{p.code}</div>
                </td>
                <td>
                    {p.priceCents === 0
                        ? "Free"
                        : `${formatMoney(p.priceCents, p.currency)} / ${p.billingInterval === "year" ? "yr" : "mo"}`}
                </td>
                <td className="qdb-cell-sub">
                    {p.deviceLimit} {p.deviceLimit === 1 ? "device" : "devices"}, {p.features.filter(f => f.enabled && TOOL_KEYS.has(f.featureKey)).length} of {TOOL_KEYS.size} tools,{" "}
                    {p.features.filter(f => f.enabled && ACTION_KEYS.has(f.featureKey)).length} of {ACTION_KEYS.size} actions
                </td>
                <td>
                    <div className="qdb-btn-row">
                        {p.isDefault && <Badge tone="green">Default</Badge>}
                        {p.isTrialPlan && policy.trial.enabled && <Badge tone="sky">Trial</Badge>}
                        {p.isActive && !p.isPublic && <Badge tone="slate">Hidden</Badge>}
                        {p.badgeLabel && (
                            <Badge tone="slate" plain>
                                {p.badgeLabel}
                            </Badge>
                        )}
                    </div>
                </td>
                <td className="qdb-num">{formatNumber(p.activeSubscribers)}</td>
                <td className="qdb-actions">
                    <div className="qdb-btn-row">
                        {p.isActive && !p.isDefault && (
                            <form method="post" action={`/api/quickdb/admin/plans/${p.id}`} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="make_default" />
                                <input type="hidden" name="return_to" value="list" />
                                <SubmitButton variant="ghost" size="sm" pendingLabel="Saving">
                                    Make default
                                </SubmitButton>
                            </form>
                        )}
                        {!p.isActive && (
                            <form method="post" action={`/api/quickdb/admin/plans/${p.id}`} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="restore" />
                                <input type="hidden" name="return_to" value="list" />
                                <SubmitButton variant="secondary" size="sm" pendingLabel="Restoring">
                                    Restore
                                </SubmitButton>
                            </form>
                        )}
                        <Link href={`/quickdb/admin/plans/${p.id}`} className="qdb-btn qdb-btn-secondary qdb-btn-sm">
                            Edit
                        </Link>
                    </div>
                </td>
            </tr>
        ));

    const head = (
        <thead>
            <tr>
                <th>Plan</th>
                <th>Price</th>
                <th>Limits</th>
                <th>Flags</th>
                <th className="qdb-num">Subscribers</th>
                <th />
            </tr>
        </thead>
    );

    return (
        <>
            <PageHeader
                title="Plans"
                description={
                    <>
                        Pricing, limits and features for every plan. Members currently see plans as:{" "}
                        <strong>{PLAN_MODE_META[policy.planMode].label}</strong>.{" "}
                        <Link href="/quickdb/admin/access" className="qdb-link">
                            Change access mode
                        </Link>
                    </>
                }
                actions={
                    <Link href="/quickdb/admin/plans/new" className="qdb-btn qdb-btn-primary">
                        Create plan
                    </Link>
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <Panel title={`Active plans (${active.length})`} flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        {head}
                        <tbody>
                            {rows(active)}
                            {active.length === 0 && <EmptyRow colSpan={6} title="No active plans" />}
                        </tbody>
                    </table>
                </div>
            </Panel>

            {archived.length > 0 && (
                <Panel
                    title={`Archived (${archived.length})`}
                    description="Not offered to anyone new. Members already on them keep them."
                    flush
                >
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            {head}
                            <tbody>{rows(archived)}</tbody>
                        </table>
                    </div>
                </Panel>
            )}
        </>
    );
}
