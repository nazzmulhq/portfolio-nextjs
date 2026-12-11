import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatMoney, formatNumber } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import PlanCard from "@src/components/quickdb-portal/PlanCard";
import { Badge, Card, CsrfInput, EmptyRow, PageHeader, StatusBadge, UsageMeter, withQuery } from "@src/components/quickdb-portal/ui";
import { EXTENSION_TOOLS, PLAN_PERMISSIONS } from "@src/lib/qdb/catalog";
import { REFUND_DAYS, REFUND_PAGE } from "@src/lib/qdb/legal";
import { getPortalPolicy, requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { MEMBER_HOME, PROFILE_PAGE, withFlash } from "@src/lib/qdb/portalPaths";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import {
    getEffectiveEntitlements,
    getUserEffectivePlanLimits,
    isTrialEligible,
    listPublicPlans,
} from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import { getSecuritySettingsSnapshot } from "@src/lib/qdb/services/settingsService";
import {
    billingProvider,
    hasBillingPortal,
    listUserPayments,
    planOnSale,
} from "@src/lib/qdb/services/stripeService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Plan & billing" };

const ACTION = "/api/quickdb/admin/settings/billing";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from now until `endMs`, never negative. */
function daysUntil(endMs: number): number {
    return Math.max(0, Math.ceil((endMs - Date.now()) / DAY_MS));
}

function BillingForm({
    csrf,
    action,
    planCode,
    children,
}: {
    csrf: string;
    action: "portal" | "cancel" | "checkout" | "switch_free";
    planCode?: string;
    children: ReactNode;
}) {
    return (
        <form method="post" action={ACTION} className="qdb-inline-form">
            <CsrfInput token={csrf} />
            <input type="hidden" name="action" value={action} />
            {planCode && <input type="hidden" name="plan_code" value={planCode} />}
            {children}
        </form>
    );
}

function UsageItem({
    label,
    value,
    max,
    display,
    note,
    included = false,
}: {
    label: string;
    value: number;
    max: number;
    display: string;
    note: string;
    included?: boolean;
}) {
    return (
        <div className="qdb-usage-item">
            <div className="qdb-usage-head">
                <span>{label}</span>
                <span className="qdb-mono">{display}</span>
            </div>
            <UsageMeter value={value} max={max} label={`${label}: ${display}`} included={included} />
            <span className="qdb-hint">{note}</span>
        </div>
    );
}

export default async function SettingsBillingPage({ searchParams }: PageProps<"/quickdb/settings/billing">) {
    const params = await searchParams;
    const [session, policy] = await Promise.all([requireOnboardedPortalSession(), getPortalPolicy()]);
    if (!plansVisibleToMembers(policy)) redirect(withFlash(PROFILE_PAGE, "error", "plans_disabled"));
    const { user } = session;

    const [current, plans, payments, trialEligible, entitlements, customFeatures, snapshot, portal] = await Promise.all([
        getUserEffectivePlanLimits(user.id),
        listPublicPlans(),
        listUserPayments(user.id),
        isTrialEligible(user.id),
        getEffectiveEntitlements(user.id),
        listCustomFeatures(),
        getSecuritySettingsSnapshot(user.id),
        hasBillingPortal(user.id),
    ]);

    const running = current.status === "active" || current.status === "trialing";
    const runningPaid = running && current.isPaid;
    const canceled = firstParam(params.canceled) === "1";
    // `?plan=<code>`: a plan picked on the public plans page (or a "Buy" link),
    // shown selected with its checkout open at the top.
    const pickCode = firstParam(params.plan)?.trim().toLowerCase();
    const picked = pickCode ? plans.find(p => p.code === pickCode) : undefined;
    const pickedIsCurrent = Boolean(picked && running && picked.code === current.planCode);
    // A paid plan that can't be bought (no payment gateway, or no Paddle price) says
    // so instead of showing a button that fails.
    const payWith = billingProvider() === "paddle" ? "Paddle" : "Stripe";
    const per = current.billingInterval === "year" ? "year" : "month";

    // What the member can use right now (admin overrides and date gates included).
    const on = new Set(Object.entries(entitlements.features).filter(([, f]) => f.enabled).map(([k]) => k));
    const tools = EXTENSION_TOOLS.filter(t => on.has(t.key));
    const actions = PLAN_PERMISSIONS.filter(p => on.has(p.key));
    const lockedActions = PLAN_PERMISSIONS.filter(p => !on.has(p.key) && p.tools.some(t => on.has(t)));
    const perks = customFeatures.filter(f => on.has(f.key));
    const devices = snapshot.devices.filter(d => toBool(d.is_active));

    // Billing period: how far into it we are. Free plans have none, so they show perks instead.
    const periodEnd =
        current.expiresAt && (current.isPaid || current.status === "trialing") ? new Date(current.expiresAt).getTime() : null;
    const periodDays = current.status === "trialing" ? policy.trial.days || 14 : current.billingInterval === "year" ? 365 : 30;
    const daysLeft = periodEnd ? daysUntil(periodEnd) : 0;
    const daysUsed = Math.min(periodDays, Math.max(0, periodDays - daysLeft));

    const meters = [
        { value: devices.length, max: Math.max(1, entitlements.device.device_limit) },
        { value: tools.length, max: EXTENSION_TOOLS.length },
        { value: actions.length, max: PLAN_PERMISSIONS.length },
        periodEnd ? { value: daysUsed, max: periodDays } : { value: perks.length, max: Math.max(1, customFeatures.length) },
    ];
    const avg = Math.round((meters.reduce((s, m) => s + Math.min(1, m.value / m.max), 0) / meters.length) * 100);

    // Monthly / yearly switch only when both kinds of paid plan exist.
    const intervals = new Set(plans.filter(p => p.priceCents > 0).map(p => p.billingInterval));
    const hasBoth = intervals.has("month") && intervals.has("year");
    const wanted = firstParam(params.interval) === "year" || firstParam(params.interval) === "month"
        ? firstParam(params.interval)
        : picked && picked.priceCents > 0 ? picked.billingInterval
        : current.isPaid ? current.billingInterval : "month";
    const shownPlans = hasBoth ? plans.filter(p => p.priceCents === 0 || p.billingInterval === wanted) : plans;
    const upgrade = plans
        .filter(p => p.priceCents > current.priceCents && p.code !== current.planCode && p.billingInterval === current.billingInterval)
        .sort((a, b) => a.priceCents - b.priceCents)[0]
        ?? plans.filter(p => p.priceCents > current.priceCents && p.code !== current.planCode).sort((a, b) => a.priceCents - b.priceCents)[0];

    return (
        <>
            <PageHeader
                title="Plan & billing"
                badges={current.status !== "none" && <Badge tone="green">{current.planName}</Badge>}
                description={`${user.name ? `${user.name} (${user.email})` : user.email} · Manage your QuickDB subscription, plan limits and payments.`}
                actions={
                    <>
                        {portal && (
                            <BillingForm csrf={session.csrfToken} action="portal">
                                <SubmitButton variant="secondary" pendingLabel="Opening">
                                    Update card
                                </SubmitButton>
                            </BillingForm>
                        )}
                        {upgrade && upgrade.priceCents > 0 && planOnSale(upgrade) && (
                            <BillingForm csrf={session.csrfToken} action="checkout" planCode={upgrade.code}>
                                <SubmitButton pendingLabel="Opening checkout">Upgrade to {upgrade.name}</SubmitButton>
                            </BillingForm>
                        )}
                    </>
                }
            />
            <Flash
                ok={firstParam(params.ok) ?? null}
                error={
                    canceled
                        ? "Checkout was canceled, so nothing was charged."
                        : firstParam(params.error) ?? (pickCode && !picked ? "invalid_plan" : null)
                }
            />

            {picked && (
                <section className="qdb-card qdb-checkout" id="checkout" aria-labelledby="checkout-heading">
                    <div className="qdb-card-row">
                        <span className="qdb-eyebrow">Your selected plan</span>
                        <Link href={MEMBER_HOME} className="qdb-link qdb-small" scroll={false}>
                            Choose another plan
                        </Link>
                    </div>
                    <div className="qdb-checkout-body">
                        <div className="qdb-checkout-plan">
                            <h2 className="qdb-h2" id="checkout-heading">
                                {picked.name}
                            </h2>
                            <span className="qdb-plan-price">
                                {formatMoney(picked.priceCents, picked.currency)}
                                <small> / {picked.billingInterval === "year" ? "year" : "month"}</small>
                            </span>
                            <p className="qdb-small qdb-muted">
                                {picked.description || (picked.priceCents === 0 ? "No card needed." : "")}
                            </p>
                        </div>
                        <div className="qdb-checkout-pay">
                            {pickedIsCurrent ? (
                                <p className="qdb-hint">This is already your plan: nothing to pay.</p>
                            ) : !planOnSale(picked) ? (
                                <div className="qdb-alert qdb-alert-warn">
                                    <Icon name="alert" />
                                    <span>
                                        This plan isn&apos;t on sale yet: online payment isn&apos;t set up. Nothing was
                                        charged.
                                    </span>
                                </div>
                            ) : picked.priceCents > 0 ? (
                                <>
                                    <span className="qdb-eyebrow">Payment</span>
                                    <ul className="qdb-list">
                                        <li>
                                            <Icon name="card" className="qdb-list-icon" />
                                            <span className="qdb-list-main">
                                                <span className="qdb-list-title">
                                                    {payWith === "Paddle"
                                                        ? "Card, PayPal, Apple Pay or Google Pay, through Paddle"
                                                        : "Card, through Stripe"}
                                                </span>
                                                <span className="qdb-list-sub">
                                                    Receipt to {user.email}.{" "}
                                                    {payWith === "Paddle"
                                                        ? "Paddle is our reseller and adds any sales tax. "
                                                        : ""}
                                                    QuickDB never sees your card number.
                                                </span>
                                            </span>
                                        </li>
                                    </ul>
                                    <BillingForm csrf={session.csrfToken} action="checkout" planCode={picked.code}>
                                        <SubmitButton block pendingLabel="Opening checkout">
                                            Continue to payment
                                        </SubmitButton>
                                    </BillingForm>
                                    <span className="qdb-hint">
                                        You can cancel any time from this page, and get a full refund within{" "}
                                        {REFUND_DAYS} days.{" "}
                                        <Link href={REFUND_PAGE} prefetch={false} className="qdb-link">
                                            Refund Policy
                                        </Link>
                                    </span>
                                </>
                            ) : runningPaid ? (
                                <p className="qdb-hint">Cancel your paid plan to move here when it ends.</p>
                            ) : (
                                <>
                                    <span className="qdb-hint">Free: no card needed.</span>
                                    <BillingForm csrf={session.csrfToken} action="switch_free" planCode={picked.code}>
                                        <SubmitButton block pendingLabel="Switching">
                                            Switch to {picked.name}
                                        </SubmitButton>
                                    </BillingForm>
                                </>
                            )}
                        </div>
                    </div>
                </section>
            )}

            <div className="qdb-grid qdb-grid-side">
                <section className="qdb-card" aria-labelledby="current-plan">
                    <div className="qdb-card-row">
                        <span className="qdb-eyebrow">Current subscription</span>
                        {current.status === "none" ? (
                            <span className="qdb-status qdb-status-off">No plan</span>
                        ) : running ? (
                            <span className="qdb-status">{current.status === "trialing" ? "Trial" : "Active"}</span>
                        ) : (
                            <StatusBadge status={current.status} />
                        )}
                    </div>
                    <div className="qdb-card-row qdb-current-plan">
                        <h2 className="qdb-h2" id="current-plan">
                            {current.status === "none" ? "No plan yet" : current.planName}
                        </h2>
                        <span className="qdb-plan-price">
                            {formatMoney(current.priceCents, current.currency)}
                            <small> / {per}</small>
                        </span>
                    </div>
                    <p className="qdb-small qdb-muted">
                        {current.status === "none"
                            ? "Pick a plan below to start using QuickDB."
                            : current.cancelAtPeriodEnd && current.expiresAt
                              ? `Ends on ${formatDate(current.expiresAt)}; nothing more will be charged.`
                              : current.status === "trialing" && current.trialEndsAt
                                ? `Trial ends ${formatDate(current.trialEndsAt)}.`
                                : current.isPaid && current.expiresAt
                                  ? `Next billing date ${formatDate(current.expiresAt)}.`
                                  : "Free plan: nothing to pay and no renewal."}
                    </p>
                    <hr className="qdb-card-divider" />
                    <span className="qdb-eyebrow">Unlocked in QuickDB</span>
                    {tools.length === 0 ? (
                        <p className="qdb-hint">Nothing is unlocked yet.</p>
                    ) : (
                        <ul className="qdb-checks qdb-checks-spaced">
                            {tools.slice(0, 5).map(t => (
                                <li key={t.key}>
                                    <Icon name="checkCircle" />
                                    {t.name}
                                </li>
                            ))}
                            {perks.slice(0, 2).map(f => (
                                <li key={f.key}>
                                    <Icon name="checkCircle" />
                                    {f.name}
                                </li>
                            ))}
                            {tools.length > 5 && (
                                <li className="qdb-muted">
                                    <Icon name="plus" />
                                    {tools.length - 5} more tools
                                </li>
                            )}
                        </ul>
                    )}
                    {trialEligible && (
                        <p className="qdb-hint qdb-mt">
                            You can try a paid plan free for {policy.trial.days} days: start the trial from the QuickDB
                            extension in VS Code.
                        </p>
                    )}
                    {runningPaid && !current.cancelAtPeriodEnd && (
                        <div className="qdb-mt">
                        <BillingForm csrf={session.csrfToken} action="cancel">
                            <SubmitButton variant="ghost" size="sm" confirmLabel="Click again to cancel" pendingLabel="Canceling">
                                Cancel subscription
                            </SubmitButton>
                        </BillingForm>
                        </div>
                    )}
                </section>

                <Card
                    title="Plan usage"
                    description={
                        periodEnd
                            ? `${current.status === "trialing" ? "Trial ends" : current.cancelAtPeriodEnd ? "Ends" : "Renews"} on ${formatDate(current.expiresAt)}.`
                            : "What your plan includes and what you use of it."
                    }
                    actions={<span className="qdb-tag">{avg}% avg</span>}
                >
                    <div className="qdb-usage">
                        <UsageItem
                            label="Devices"
                            value={devices.length}
                            max={meters[0].max}
                            display={`${devices.length} / ${formatNumber(entitlements.device.device_limit)}`}
                            note={devices.length ? devices.slice(0, 3).map(d => d.device_name).join(", ") : "No signed-in VS Code or desktop app yet"}
                        />
                        <UsageItem
                            label="Tools"
                            value={tools.length}
                            max={EXTENSION_TOOLS.length}
                            display={`${tools.length} / ${EXTENSION_TOOLS.length}`}
                            included
                            note={tools.length === EXTENSION_TOOLS.length ? "Every QuickDB tool" : `${EXTENSION_TOOLS.length - tools.length} need another plan`}
                        />
                        <UsageItem
                            label="Actions"
                            value={actions.length}
                            max={PLAN_PERMISSIONS.length}
                            display={`${actions.length} / ${PLAN_PERMISSIONS.length}`}
                            included
                            note={lockedActions.length ? `Locked: ${lockedActions.slice(0, 3).map(p => p.name.toLowerCase()).join(", ")}${lockedActions.length > 3 ? "…" : ""}` : "Nothing is locked inside your tools"}
                        />
                        {periodEnd ? (
                            <UsageItem
                                label={current.status === "trialing" ? "Trial" : "Billing period"}
                                value={daysUsed}
                                max={periodDays}
                                display={`${daysLeft} days left`}
                                note={`Day ${daysUsed} of ${periodDays}`}
                                included
                            />
                        ) : (
                            <UsageItem
                                label="Perks"
                                value={perks.length}
                                max={meters[3].max}
                                display={`${perks.length} / ${customFeatures.length}`}
                                included
                                note={perks.length ? perks.map(f => f.name).join(", ") : "No extra perks on this plan"}
                            />
                        )}
                    </div>
                </Card>
            </div>

            <section className="qdb-stack" aria-labelledby="plans-heading">
                <div className="qdb-section-head">
                    <div>
                        <h2 className="qdb-h2" id="plans-heading">
                            QuickDB plans
                        </h2>
                        <p className="qdb-lede qdb-small">Switch any time. Upgrades apply inside VS Code as soon as payment clears.</p>
                    </div>
                    {hasBoth && (
                        <nav className="qdb-seg" aria-label="Billing interval">
                            <Link href={withQuery(MEMBER_HOME, { interval: "month", plan: picked?.code })} aria-current={wanted === "month" ? "true" : undefined} scroll={false}>
                                Monthly
                            </Link>
                            <Link href={withQuery(MEMBER_HOME, { interval: "year", plan: picked?.code })} aria-current={wanted === "year" ? "true" : undefined} scroll={false}>
                                Yearly
                            </Link>
                        </nav>
                    )}
                </div>
                <div className="qdb-plans">
                    {shownPlans.map(plan => {
                        const isCurrent = running && plan.code === current.planCode;
                        return (
                            <PlanCard
                                key={plan.id}
                                plan={plan}
                                customFeatures={customFeatures}
                                current={isCurrent}
                                selected={picked?.code === plan.code}
                            >
                                {isCurrent ? (
                                    <span className="qdb-btn qdb-btn-muted qdb-btn-block" aria-disabled="true">
                                        Current plan
                                    </span>
                                ) : !planOnSale(plan) ? (
                                    <span className="qdb-btn qdb-btn-muted qdb-btn-block" aria-disabled="true">
                                        Not on sale yet
                                    </span>
                                ) : plan.priceCents > 0 ? (
                                    <BillingForm csrf={session.csrfToken} action="checkout" planCode={plan.code}>
                                        <SubmitButton block pendingLabel="Opening checkout">
                                            {plan.priceCents > current.priceCents ? "Upgrade" : "Switch"} to plan
                                        </SubmitButton>
                                    </BillingForm>
                                ) : runningPaid ? (
                                    <span className="qdb-hint">Cancel your paid plan to move here when it ends.</span>
                                ) : (
                                    <BillingForm csrf={session.csrfToken} action="switch_free" planCode={plan.code}>
                                        <SubmitButton block variant="secondary" pendingLabel="Switching">
                                            Switch to plan
                                        </SubmitButton>
                                    </BillingForm>
                                )}
                            </PlanCard>
                        );
                    })}
                </div>
            </section>

            <div className="qdb-grid qdb-grid-side">
                <Card title="Payment method" icon="card">
                    {portal ? (
                        <div className="qdb-stack">
                            <ul className="qdb-list">
                                <li>
                                    <Icon name="card" className="qdb-list-icon" />
                                    <span className="qdb-list-main">
                                        <span className="qdb-list-title">Card on file with {payWith}</span>
                                        <span className="qdb-list-sub">QuickDB never sees or stores your card number.</span>
                                    </span>
                                    <Badge tone="slate">Default</Badge>
                                </li>
                            </ul>
                            <dl className="qdb-dl">
                                <div>
                                    <dt>Billing email</dt>
                                    <dd className="qdb-mono">{user.email}</dd>
                                </div>
                            </dl>
                            <form method="post" action={ACTION}>
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="portal" />
                                <SubmitButton block variant="secondary" pendingLabel="Opening">
                                    Edit billing details
                                </SubmitButton>
                            </form>
                        </div>
                    ) : (
                        <p className="qdb-hint">
                            No card on file. You add one at checkout, and {payWith} keeps it: QuickDB never sees your
                            card number.
                        </p>
                    )}
                </Card>

                <Card
                    title="Billing history"
                    flush
                    actions={<span className="qdb-small qdb-muted">{payments.length ? `Last ${Math.min(payments.length, 12)} payments` : "No payments"}</span>}
                >
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th scope="col">Invoice</th>
                                    <th scope="col">Date</th>
                                    <th scope="col">Plan</th>
                                    <th scope="col">Amount</th>
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.slice(0, 12).map(pay => (
                                    <tr key={pay.id}>
                                        <td className="qdb-mono">{(pay.paddle_transaction_id || pay.stripe_invoice_id || pay.id).slice(-12).toUpperCase()}</td>
                                        <td>{formatDate(pay.paid_at || pay.created_at)}</td>
                                        <td>{pay.plan_name ?? "—"}</td>
                                        <td className="qdb-mono">{formatMoney(Number(pay.amount_cents), pay.currency)}</td>
                                        <td>
                                            <StatusBadge status={pay.status} />
                                        </td>
                                    </tr>
                                ))}
                                {payments.length === 0 && (
                                    <EmptyRow colSpan={5} title="No payments yet">
                                        Receipts appear here after your first paid plan.
                                    </EmptyRow>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {portal && payments.length > 0 && (
                        <p className="qdb-hint qdb-card-foot">Invoice PDFs and receipts are in {payWith}: use Edit billing details.</p>
                    )}
                </Card>
            </div>
        </>
    );
}
