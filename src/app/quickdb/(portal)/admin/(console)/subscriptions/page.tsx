import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatMoney } from "@src/components/quickdb-portal/format";
import { Badge, EmptyRow, FilterChips, PageHeader, Panel, StatusBadge, withQuery } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAdminSubscriptions } from "@src/lib/qdb/services/adminService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Subscriptions" };

const BASE = "/quickdb/admin/subscriptions";
const STATUSES = ["", "active", "trialing", "past_due", "canceled"];

export default async function AdminSubscriptionsPage({ searchParams }: PageProps<"/quickdb/admin/subscriptions">) {
    const params = await searchParams;
    const status = firstParam(params.status) || "";
    const plan = firstParam(params.plan) || "";
    const q = firstParam(params.q) || "";
    await requireAdminPortalSession("admin.subscriptions.manage");
    const [subs, plans] = await Promise.all([
        listAdminSubscriptions({ status: STATUSES.includes(status) ? status : "", planCode: plan, search: q }),
        listActivePlans(),
    ]);

    return (
        <>
            <PageHeader
                title="Subscriptions"
                eyebrow="Admin console"
                description="Every plan a member holds or has held, newest change first. Showing up to 200."
                actions={
                    <Link href="/quickdb/admin/plans" className="qdb-btn qdb-btn-secondary">
                        Edit plans
                    </Link>
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <Panel flush>
                <Form action={BASE} className="qdb-toolbar">
                    {status && <input type="hidden" name="status" value={status} />}
                    <div className="qdb-field qdb-grow">
                        <label htmlFor="q" className="qdb-label">
                            Member email
                        </label>
                        <input id="q" name="q" type="search" defaultValue={q} className="qdb-input" />
                    </div>
                    <div className="qdb-field">
                        <label htmlFor="plan" className="qdb-label">
                            Plan
                        </label>
                        <select id="plan" name="plan" defaultValue={plan} className="qdb-select">
                            <option value="">Any plan</option>
                            {plans.map(p => (
                                <option key={p.code} value={p.code}>
                                    {p.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <button type="submit" className="qdb-btn qdb-btn-secondary">
                        Apply
                    </button>
                </Form>
                <div className="qdb-toolbar">
                    <FilterChips
                        items={STATUSES.map(s => ({
                            href: withQuery(BASE, { q, plan, status: s }),
                            label: s ? s.replace("_", " ") : "All",
                            active: status === s,
                        }))}
                    />
                </div>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Member</th>
                                <th>Plan</th>
                                <th>Status</th>
                                <th>Billing</th>
                                <th>Period ends</th>
                            </tr>
                        </thead>
                        <tbody>
                            {subs.map(s => (
                                <tr key={s.id}>
                                    <td>
                                        <Link href={`/quickdb/admin/users/${s.user_id}`} className="qdb-link">
                                            {s.user_email}
                                        </Link>
                                    </td>
                                    <td>
                                        <div className="qdb-cell-main">{s.plan_name}</div>
                                        <div className="qdb-cell-sub">
                                            {Number(s.price_cents) === 0
                                                ? "Free"
                                                : `${formatMoney(Number(s.price_cents), s.currency)} / ${s.billing_interval === "year" ? "yr" : "mo"}`}
                                        </div>
                                    </td>
                                    <td>
                                        <StatusBadge status={s.status} />{" "}
                                        {toBool(s.cancel_at_period_end) && <Badge tone="amber">Ending</Badge>}
                                    </td>
                                    <td className="qdb-cell-sub">
                                        {s.stripe_subscription_id
                                            ? s.stripe_subscription_id.startsWith("sub_dev_")
                                                ? "Test checkout"
                                                : "Stripe"
                                            : "Granted"}
                                    </td>
                                    <td>{formatDate(s.current_period_end)}</td>
                                </tr>
                            ))}
                            {subs.length === 0 && <EmptyRow colSpan={5} title="No subscriptions match" />}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
