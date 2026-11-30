import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getUserEffectivePlanLimits,
    listActivePlans,
} from "@src/lib/qdb/services/entitlementService";
import { listUserPayments } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export default async function SettingsBillingPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; canceled?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const [currentPlan, plans, payments] = await Promise.all([
        getUserEffectivePlanLimits(session.user.id),
        listActivePlans(),
        listUserPayments(session.user.id),
    ]);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/billing"
            pageTitle="Billing & Subscription"
            pageSubtitle="Manage your active plan, Stripe Billing Portal, upgrades, and invoice history."
            okMessage={params.ok ? `Billing updated (${params.ok}).` : null}
            errorMessage={
                params.canceled === "1"
                    ? "Checkout canceled — no charges made."
                    : params.error || null
            }
        >
            <div className="qdb-card flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="qdb-muted">Current Subscription</div>
                    <div className="text-xl font-bold mt-1 uppercase">
                        {currentPlan.planName}{" "}
                        <span className="qdb-badge qdb-badge-green ml-2">{currentPlan.status}</span>
                    </div>
                    {currentPlan.cancelAtPeriodEnd && (
                        <div className="text-xs text-amber-300 mt-1">
                            Scheduled to cancel at end of billing period.
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                    <form method="post" action="/api/quickdb/admin/settings/billing">
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        <input type="hidden" name="action" value="portal" />
                        <button type="submit" className="qdb-btn qdb-btn-secondary">
                            Open Billing Portal
                        </button>
                    </form>
                    {currentPlan.planCode !== "free" && !currentPlan.cancelAtPeriodEnd && (
                        <form method="post" action="/api/quickdb/admin/settings/billing">
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <input type="hidden" name="action" value="cancel" />
                            <button type="submit" className="qdb-btn qdb-btn-danger">
                                Cancel Subscription
                            </button>
                        </form>
                    )}
                </div>
            </div>

            <div className="qdb-grid-3">
                {plans
                    .filter(p => p.code !== "free")
                    .map(p => (
                        <div key={p.id} className="qdb-card flex flex-col justify-between gap-4">
                            <div>
                                <h2 className="qdb-h2">{p.name}</h2>
                                <div className="text-lg font-bold text-emerald-400">
                                    ${(p.priceCents / 100).toFixed(2)} / {p.billingInterval}
                                </div>
                                <p className="qdb-muted mt-2">{p.description}</p>
                            </div>
                            <form method="post" action="/api/quickdb/admin/settings/billing">
                                <input type="hidden" name="csrf_token" value={session.csrfToken} />
                                <input type="hidden" name="action" value="checkout" />
                                <input type="hidden" name="plan_code" value={p.code} />
                                <button
                                    type="submit"
                                    className="qdb-btn qdb-btn-primary qdb-btn-full"
                                >
                                    Switch to {p.name}
                                </button>
                            </form>
                        </div>
                    ))}
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Payment History</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {payments.map(pay => (
                            <tr key={pay.id}>
                                <td>
                                    ${(pay.amount_cents / 100).toFixed(2)} {pay.currency.toUpperCase()}
                                </td>
                                <td>
                                    <span className="qdb-badge qdb-badge-green">{pay.status}</span>
                                </td>
                                <td className="qdb-muted">
                                    {new Date(pay.paid_at || pay.created_at).toISOString()}
                                </td>
                            </tr>
                        ))}
                        {payments.length === 0 && (
                            <tr>
                                <td colSpan={3} className="qdb-muted">
                                    No paid invoices recorded.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
