import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatMoney } from "@src/components/quickdb-portal/format";
import PlanCard from "@src/components/quickdb-portal/PlanCard";
import { CsrfInput, EmptyRow, PageHeader, Panel, StatusBadge } from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getUserEffectivePlanLimits,
    isTrialEligible,
    listPublicPlans,
} from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import { listUserPayments } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Plan & billing" };

const ACTION = "/api/quickdb/admin/settings/billing";

export default async function SettingsBillingPage({ searchParams }: PageProps<"/quickdb/settings/billing">) {
    const params = await searchParams;
    const [session, policy] = await Promise.all([requireOnboardedPortalSession(), getPortalPolicy()]);
    if (!plansVisibleToMembers(policy)) {
        redirect("/quickdb/dashboard?error=plans_disabled");
    }

    const [current, plans, payments, trialEligible] = await Promise.all([
        getUserEffectivePlanLimits(session.user.id),
        listPublicPlans(),
        listUserPayments(session.user.id),
        isTrialEligible(session.user.id),
    ]);
    const running = current.status === "active" || current.status === "trialing";
    const runningPaid = running && current.isPaid;
    const canceled = firstParam(params.canceled) === "1";

    return (
        <>
            <PageHeader
                title="Plan & billing"
                description="Change plans, manage your card and download receipts. Upgrades take effect as soon as payment clears."
            />
            <Flash
                ok={firstParam(params.ok) ?? null}
                error={canceled ? "Checkout was canceled, so nothing was charged." : firstParam(params.error) ?? null}
            />

            <Panel
                title="Current plan"
                actions={
                    <>
                        {runningPaid && (
                            <form method="post" action={ACTION} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="portal" />
                                <SubmitButton variant="secondary" size="sm" pendingLabel="Opening">
                                    Manage card and invoices
                                </SubmitButton>
                            </form>
                        )}
                        {runningPaid && !current.cancelAtPeriodEnd && (
                            <form method="post" action={ACTION} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="cancel" />
                                <SubmitButton
                                    variant="danger"
                                    size="sm"
                                    confirmLabel="Click again to cancel"
                                    pendingLabel="Canceling"
                                >
                                    Cancel subscription
                                </SubmitButton>
                            </form>
                        )}
                    </>
                }
            >
                <dl className="qdb-spec">
                    <dt>Plan</dt>
                    <dd>{current.status === "none" ? "No plan yet" : current.planName}</dd>
                    <dt>Price</dt>
                    <dd>
                        {current.priceCents === 0
                            ? "Free"
                            : `${formatMoney(current.priceCents, current.currency)} per ${current.billingInterval === "year" ? "year" : "month"}`}
                    </dd>
                    <dt>Status</dt>
                    <dd>
                        <StatusBadge status={current.status} />
                    </dd>
                    <dt>{current.cancelAtPeriodEnd ? "Ends on" : current.status === "trialing" ? "Trial ends" : "Renews"}</dt>
                    <dd>
                        {current.isPaid || current.status === "trialing" ? formatDate(current.expiresAt) : "Doesn't expire"}
                    </dd>
                </dl>
                {trialEligible && (
                    <p className="qdb-hint">
                        You&apos;re eligible for a {policy.trial.days}-day free trial. Start it from the QuickDB extension in VS Code.
                    </p>
                )}
            </Panel>

            <section className="qdb-stack" aria-labelledby="plans-heading">
                <h2 className="qdb-h2" id="plans-heading">
                    Available plans
                </h2>
                <div className="qdb-plans">
                    {plans.map(plan => {
                        const isCurrent = running && plan.code === current.planCode;
                        return (
                            <PlanCard key={plan.id} plan={plan} current={isCurrent}>
                                {isCurrent ? (
                                    <span className="qdb-hint">You&apos;re on this plan.</span>
                                ) : plan.priceCents > 0 ? (
                                    <form method="post" action={ACTION}>
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="action" value="checkout" />
                                        <input type="hidden" name="plan_code" value={plan.code} />
                                        <SubmitButton
                                            block
                                            variant={plan.priceCents > current.priceCents ? "primary" : "secondary"}
                                            pendingLabel="Opening checkout"
                                        >
                                            {plan.priceCents > current.priceCents ? "Upgrade" : "Switch"} to {plan.name}
                                        </SubmitButton>
                                    </form>
                                ) : runningPaid ? (
                                    <span className="qdb-hint">
                                        Cancel your paid plan to move here when the current period ends.
                                    </span>
                                ) : (
                                    <form method="post" action={ACTION}>
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="action" value="switch_free" />
                                        <input type="hidden" name="plan_code" value={plan.code} />
                                        <SubmitButton block variant="secondary" pendingLabel="Switching">
                                            Switch to {plan.name}
                                        </SubmitButton>
                                    </form>
                                )}
                            </PlanCard>
                        );
                    })}
                </div>
            </section>

            <Panel title="Payments" flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Status</th>
                                <th className="qdb-num">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {payments.map(pay => (
                                <tr key={pay.id}>
                                    <td>{formatDate(pay.paid_at || pay.created_at)}</td>
                                    <td>
                                        <StatusBadge status={pay.status} />
                                    </td>
                                    <td className="qdb-num">
                                        {formatMoney(Number(pay.amount_cents), pay.currency)}
                                    </td>
                                </tr>
                            ))}
                            {payments.length === 0 && (
                                <EmptyRow colSpan={3} title="No payments yet">
                                    Receipts appear here after your first paid plan.
                                </EmptyRow>
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}

