import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatMoney, lowerFirst } from "@src/components/quickdb-portal/format";
import GetStarted from "@src/components/quickdb-portal/GetStarted";
import { Icon } from "@src/components/quickdb-portal/icons";
import PlanCompare from "@src/components/quickdb-portal/PlanCompare";
import { IntervalSwitch, plansForInterval } from "@src/components/quickdb-portal/PlanPageParts";
import {
    CoverageGrid,
    coverageFromKeys,
    GAINS_SHOWN,
    gainsRemainder,
    planGainsOver,
} from "@src/components/quickdb-portal/PlanPicker";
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
import { toBool, type PlanWithFeatures } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Plan & billing" };

const ACTION = "/api/quickdb/admin/settings/billing";
const DAY_MS = 24 * 60 * 60 * 1000;
/** Opens "Change plan" and scrolls to it. */
const CHANGE_PLAN = `${withQuery(MEMBER_HOME, { compare: "1" })}#plans`;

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
    const okCode = firstParam(params.ok) ?? null;
    const welcome = okCode === "welcome";
    // `?plan=<code>`: a plan picked on the public plans page (or a "Buy" link),
    // shown with its checkout open at the top.
    const pickCode = firstParam(params.plan)?.trim().toLowerCase();
    const picked = pickCode ? plans.find(p => p.code === pickCode) : undefined;
    const pickedIsCurrent = Boolean(picked && running && picked.code === current.planCode);
    const payWith = billingProvider() === "paddle" ? "Paddle" : "Stripe";
    const per = current.billingInterval === "year" ? "year" : "month";

    // What the member can use right now (admin overrides and date gates included).
    const on = new Set(Object.entries(entitlements.features).filter(([, f]) => f.enabled).map(([k]) => k));
    const tools = EXTENSION_TOOLS.filter(t => on.has(t.key));
    const actions = PLAN_PERMISSIONS.filter(p => on.has(p.key));
    const lockedActions = PLAN_PERMISSIONS.filter(p => !on.has(p.key) && p.tools.some(t => on.has(t)));
    const perks = customFeatures.filter(f => on.has(f.key));
    const devices = snapshot.devices.filter(d => toBool(d.is_active));
    const deviceLimit = entitlements.device.device_limit;

    // Billing period: how far into it we are. Free plans have none.
    const periodEnd =
        current.expiresAt && (current.isPaid || current.status === "trialing") ? new Date(current.expiresAt).getTime() : null;
    const periodDays = current.status === "trialing" ? policy.trial.days || 14 : current.billingInterval === "year" ? 365 : 30;
    const daysLeft = periodEnd ? daysUntil(periodEnd) : 0;
    const daysUsed = Math.min(periodDays, Math.max(0, periodDays - daysLeft));

    const currentPlan = running ? plans.find(p => p.code === current.planCode) : undefined;

    // The plan table shows one billing interval at a time when both exist.
    const { shown, hasBoth, interval } = plansForInterval(
        plans,
        firstParam(params.interval),
        (picked && picked.priceCents > 0 ? picked.billingInterval : current.isPaid ? current.billingInterval : "month") === "year"
            ? "year"
            : "month",
    );
    // Open while there's no running plan to manage, or when asked to (interval switch, "Change plan").
    const plansOpen = !running || Boolean(firstParam(params.interval)) || firstParam(params.compare) === "1";

    // The next plan up, same billing interval first, and what it adds over what the member has now.
    const pricier = plans
        .filter(p => p.priceCents > current.priceCents && p.code !== current.planCode)
        .sort((a, b) => a.priceCents - b.priceCents);
    const upgrade = running ? (pricier.find(p => p.billingInterval === current.billingInterval) ?? pricier[0]) : undefined;
    const upgradeGains = upgrade ? planGainsOver(upgrade, on, current.planName, customFeatures) : null;
    const upgradeMoreDevices = upgrade ? upgrade.deviceLimit > deviceLimit : false;
    const showUpgrade = Boolean(
        upgrade && upgradeGains && (upgradeGains.items.length > 0 || upgradeGains.actions.length > 0 || upgradeMoreDevices),
    );
    const upgradeRest = upgradeGains ? gainsRemainder(upgradeGains) : null;

    const renewal =
        current.status === "none"
            ? "Choose a plan below to start using QuickDB."
            : current.cancelAtPeriodEnd && current.expiresAt
              ? `Ends on ${formatDate(current.expiresAt)}; nothing more will be charged.`
              : current.status === "trialing" && current.trialEndsAt
                ? `Free trial until ${formatDate(current.trialEndsAt)}.`
                : current.isPaid && current.expiresAt
                  ? `Renews on ${formatDate(current.expiresAt)}.`
                  : running
                    ? "Free: nothing to pay and no renewal."
                    : "This plan isn't running. Choose a plan below to continue.";

    /** The table's per-plan control. */
    const planAction = (plan: PlanWithFeatures) => {
        const muted = "qdb-btn qdb-btn-block qdb-btn-sm qdb-btn-muted";
        if (running && plan.code === current.planCode) {
            return (
                <span className={muted} aria-disabled="true">
                    Current plan
                </span>
            );
        }
        if (!planOnSale(plan)) {
            return (
                <span className={muted} aria-disabled="true">
                    Not on sale yet
                </span>
            );
        }
        if (plan.priceCents > 0) {
            const up = !running || plan.priceCents > current.priceCents;
            return (
                <BillingForm csrf={session.csrfToken} action="checkout" planCode={plan.code}>
                    <SubmitButton block size="sm" variant={up ? "primary" : "secondary"} pendingLabel="Opening checkout">
                        {!running ? `Choose ${plan.name}` : up ? `Upgrade to ${plan.name}` : `Switch to ${plan.name}`}
                    </SubmitButton>
                </BillingForm>
            );
        }
        if (runningPaid) {
            return (
                <span className={muted} aria-disabled="true" title="Cancel your paid plan to move here when it ends.">
                    Cancel {current.planName} first
                </span>
            );
        }
        return (
            <BillingForm csrf={session.csrfToken} action="switch_free" planCode={plan.code}>
                <SubmitButton block size="sm" variant="secondary" pendingLabel="Switching">
                    {running ? `Switch to ${plan.name}` : `Start with ${plan.name}`}
                </SubmitButton>
            </BillingForm>
        );
    };

    return (
        <>
            <PageHeader
                title="Plan & billing"
                description="Your QuickDB plan, what it opens in your editor, and your payments."
                actions={
                    portal && (
                        <BillingForm csrf={session.csrfToken} action="portal">
                            <SubmitButton variant="secondary" pendingLabel="Opening">
                                Update card
                            </SubmitButton>
                        </BillingForm>
                    )
                }
            />
            <Flash
                ok={welcome ? null : okCode}
                error={
                    canceled
                        ? "Checkout was canceled, so nothing was charged."
                        : firstParam(params.error) ?? (pickCode && !picked ? "invalid_plan" : null)
                }
            />

            {(welcome || devices.length === 0) && (
                <GetStarted
                    welcome={welcome}
                    firstName={user.name?.trim().split(/\s+/)[0] ?? ""}
                    planName={running ? current.planName : null}
                    deviceNames={devices.map(d => d.device_name)}
                />
            )}

            {picked && (
                <section className="qdb-card qdb-checkout" id="checkout" aria-labelledby="checkout-heading">
                    <div className="qdb-card-row">
                        <span className="qdb-eyebrow">Your selected plan</span>
                        <Link href={CHANGE_PLAN} className="qdb-link qdb-small">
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

            <section className="qdb-card qdb-myplan" aria-labelledby="current-plan">
                <div className="qdb-myplan-main">
                    <div className="qdb-card-row">
                        <span className="qdb-myplan-label">Your plan</span>
                        {current.status === "none" ? (
                            <span className="qdb-status qdb-status-off">No plan</span>
                        ) : running ? (
                            <span className="qdb-status">{current.status === "trialing" ? "Trial" : "Active"}</span>
                        ) : (
                            <StatusBadge status={current.status} />
                        )}
                    </div>
                    <div className="qdb-myplan-title">
                        <h2 className="qdb-myplan-name" id="current-plan">
                            {current.status === "none" ? "No plan yet" : current.planName}
                        </h2>
                        {current.status !== "none" && (
                            <span className="qdb-plan-price">
                                {formatMoney(current.priceCents, current.currency)}
                                <small> / {per}</small>
                            </span>
                        )}
                    </div>
                    {currentPlan?.description && <p className="qdb-myplan-desc">{currentPlan.description}</p>}
                    <p className="qdb-small qdb-muted">{renewal}</p>
                    {periodEnd && (
                        <div className="qdb-myplan-period">
                            <div className="qdb-usage-head">
                                <span>{current.status === "trialing" ? "Trial" : "This billing period"}</span>
                                <span className="qdb-mono">
                                    {daysLeft} {daysLeft === 1 ? "day" : "days"} left
                                </span>
                            </div>
                            <UsageMeter
                                value={daysUsed}
                                max={periodDays}
                                label={`Day ${daysUsed} of ${periodDays}`}
                                included
                            />
                        </div>
                    )}
                    {perks.length > 0 && (
                        <div className="qdb-myplan-perks">
                            <span className="qdb-myplan-label">Extras on your plan</span>
                            <ul>
                                {perks.map(f => (
                                    <li key={f.key}>
                                        <Icon name="gift" />
                                        <span>{f.name}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {trialEligible && (
                        <p className="qdb-hint">
                            You can try a paid plan free for {policy.trial.days} days: start the trial from the QuickDB
                            extension.
                        </p>
                    )}
                    <div className="qdb-myplan-foot">
                        {running && (
                            <Link href={CHANGE_PLAN} className="qdb-btn qdb-btn-sm qdb-btn-secondary">
                                Change plan
                            </Link>
                        )}
                        {runningPaid && !current.cancelAtPeriodEnd && (
                            <BillingForm csrf={session.csrfToken} action="cancel">
                                <SubmitButton
                                    variant="ghost"
                                    size="sm"
                                    confirmLabel="Click again to cancel"
                                    pendingLabel="Canceling"
                                >
                                    Cancel subscription
                                </SubmitButton>
                            </BillingForm>
                        )}
                    </div>
                </div>

                <div className="qdb-myplan-side">
                    <span className="qdb-myplan-label">Open in QuickDB now</span>
                    <CoverageGrid coverage={coverageFromKeys(on)} large />
                    <span className="qdb-cov-legend" aria-hidden="true">
                        <span>
                            <span className="qdb-cov-cell qdb-cov-on" />
                            On your plan
                        </span>
                        <span>
                            <span className="qdb-cov-cell" />
                            Needs another plan
                        </span>
                    </span>
                    <dl className="qdb-myplan-stats">
                        <div>
                            <dt>Tools</dt>
                            <dd>
                                <b>{tools.length}</b> of {EXTENSION_TOOLS.length}
                            </dd>
                        </div>
                        <div>
                            <dt>Actions</dt>
                            <dd>
                                <b>{actions.length}</b> of {PLAN_PERMISSIONS.length}
                            </dd>
                        </div>
                        <div>
                            <dt>Devices</dt>
                            <dd>
                                <b>{devices.length}</b> of {deviceLimit}
                            </dd>
                        </div>
                    </dl>
                    <p className="qdb-hint">
                        {lockedActions.length > 0
                            ? `Locked inside your tools: ${lockedActions.slice(0, 3).map(p => lowerFirst(p.name)).join(", ")}${
                                  lockedActions.length > 3 ? ` and ${lockedActions.length - 3} more` : ""
                              }.`
                            : tools.length > 0
                              ? "Every action inside your tools is open."
                              : "No tools are open yet."}{" "}
                        <Link href={`${PROFILE_PAGE}#devices`} className="qdb-link">
                            Manage devices
                        </Link>
                    </p>
                </div>
            </section>

            {showUpgrade && upgrade && upgradeGains && (
                <section className="qdb-card qdb-upsell" aria-labelledby="upsell-heading">
                    <div className="qdb-upsell-head">
                        <h2 className="qdb-upsell-title" id="upsell-heading">
                            Get more with {upgrade.name}
                        </h2>
                        <span className="qdb-plan-price">
                            {formatMoney(upgrade.priceCents, upgrade.currency)}
                            <small> / {upgrade.billingInterval === "year" ? "year" : "month"}</small>
                        </span>
                    </div>
                    <div className="qdb-upsell-gains">
                        <span className="qdb-pick-gains-title">Everything you have now, plus</span>
                        <ul className="qdb-upsell-list">
                            {upgradeGains.items.slice(0, GAINS_SHOWN).map(item => (
                                <li key={item}>
                                    <Icon name="check" />
                                    <span>{item}</span>
                                </li>
                            ))}
                            {upgradeMoreDevices && (
                                <li>
                                    <Icon name="check" />
                                    <span>Up to {upgrade.deviceLimit} devices</span>
                                </li>
                            )}
                        </ul>
                        {upgradeRest && <span className="qdb-hint">{upgradeRest}</span>}
                    </div>
                    <div className="qdb-upsell-act">
                        {planOnSale(upgrade) ? (
                            <BillingForm csrf={session.csrfToken} action="checkout" planCode={upgrade.code}>
                                <SubmitButton block pendingLabel="Opening checkout">
                                    Upgrade to {upgrade.name}
                                </SubmitButton>
                            </BillingForm>
                        ) : (
                            <span className="qdb-btn qdb-btn-block qdb-btn-muted" aria-disabled="true">
                                Not on sale yet
                            </span>
                        )}
                        <Link href={CHANGE_PLAN} className="qdb-link qdb-small">
                            Compare every plan
                        </Link>
                    </div>
                </section>
            )}

            <details className="qdb-pick-more qdb-bill-plans" id="plans" open={plansOpen}>
                <summary>
                    <Icon name="chevron" />
                    {running ? "Change plan" : "Choose a plan"}
                    <small>Every tool and action, plan by plan</small>
                </summary>
                <div className="qdb-bill-plans-body">
                    {hasBoth && (
                        <IntervalSwitch basePath={MEMBER_HOME} interval={interval} query={{ plan: picked?.code }} hash="#plans" />
                    )}
                    <PlanCompare
                        plans={shown}
                        customFeatures={customFeatures}
                        refundDays={REFUND_DAYS}
                        currentCode={running ? current.planCode : null}
                        action={planAction}
                        showHeading={false}
                    />
                    <p className="qdb-hint">
                        Upgrades open in your editor as soon as payment clears. Full refund within {REFUND_DAYS} days
                        of any payment.{" "}
                        <Link href={REFUND_PAGE} prefetch={false} className="qdb-link">
                            Refund Policy
                        </Link>
                    </p>
                </div>
            </details>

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
                            card number. Receipts go to {user.email}.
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
