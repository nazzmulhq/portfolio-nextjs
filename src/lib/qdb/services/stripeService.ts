import { getQdbConfig } from "../config";
import { hmacSha256Hex, randomToken, timingSafeEqualStr } from "../crypto";
import { withTransaction } from "../db";
import { qdbLogger } from "../logger";
import { kvGetDel, kvSetEx } from "../redis";
import { billingRepository, entitlementRepository } from "../repositories";
import {
    findActivePlan,
    getUserEffectivePlanLimits,
    invalidateEntitlementCache,
    isTrialEligible,
    listPublicPlans,
} from "./entitlementService";
import { activatePaidPlanAndCompleteOnboarding, ensureFallbackPlan } from "./onboardingService";
import {
    cancelPaddleSubscription,
    createPaddlePortalUrl,
    paddleCheckoutUrl,
    paddleReady,
    startPaddlePurchase,
    verifyPaddleTransaction,
} from "./paddleService";
import { getPlatformPolicy, plansVisibleToMembers } from "./platformPolicyService";
import { toIso, type PlanWithFeatures } from "./types";

interface DevCheckoutSessionRecord {
    sessionId: string;
    userId: string;
    planCode: string;
    amountCents: number;
    currency: string;
    extAuthTxId: string | null;
    paid: boolean;
    planName?: string;
    billingInterval?: string;
}

/**
 * Resolves the plan a member may buy: active, public and paid. Legacy clients
 * send package codes like "enterprise_monthly", so prefixes are honored too.
 */
export function matchPurchasablePlan<T extends { code: string; priceCents: number }>(
    publicPlans: T[],
    input: { plan_code?: string; package_code?: string },
): T | null {
    const plans = publicPlans.filter(p => p.priceCents > 0);
    const direct = (input.plan_code || input.package_code || "").trim().toLowerCase();
    const exact = plans.find(p => p.code === direct);
    if (exact) return exact;
    const pkg = (input.package_code || "").trim().toLowerCase();
    if (!pkg) return null;
    // Longest code first so "pro" never shadows "pro_plus".
    const byLength = [...plans].sort((a, b) => b.code.length - a.code.length);
    return byLength.find(p => pkg.startsWith(p.code)) ?? null;
}

export async function resolvePurchasablePlan(input: {
    plan_code?: string;
    package_code?: string;
}): Promise<PlanWithFeatures | null> {
    return matchPurchasablePlan(await listPublicPlans(), input);
}

async function stripeRequest<T = Record<string, unknown>>(
    path: string,
    method: "GET" | "POST",
    formParams?: URLSearchParams,
): Promise<T> {
    const cfg = getQdbConfig();
    if (!cfg.stripeSecretKey) {
        throw new Error("Stripe secret key is not configured.");
    }
    const res = await fetch(`https://api.stripe.com${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${cfg.stripeSecretKey}`,
            ...(formParams ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        },
        body: formParams ? formParams.toString() : undefined,
    });
    const json = (await res.json()) as T & { error?: { message?: string } };
    if (!res.ok) {
        throw new Error(json.error?.message || `Stripe API error (${res.status})`);
    }
    return json;
}

/**
 * Who takes payments: Paddle once its key and Paddle.js token are set (it wins,
 * see paddleService.ts), else Stripe, else development's simulated checkout.
 * The functions below are the one billing entry point the routes use; each
 * hands Paddle members to paddleService.
 */
export type BillingProvider = "paddle" | "stripe" | "dev";

export function billingProvider(): BillingProvider | null {
    const cfg = getQdbConfig();
    if (paddleReady()) return "paddle";
    if (cfg.stripeSecretKey) return "stripe";
    return cfg.allowDevAuth ? "dev" : null;
}

/**
 * Whether a paid plan can be bought right now. Through Paddle each plan also
 * needs its Paddle price (set on the admin Plans page); without one it shows
 * "Not on sale yet" like every paid plan does while no payments are set up.
 */
export function planOnSale(plan: { priceCents: number; paddlePriceId: string | null }): boolean {
    if (plan.priceCents <= 0) return true;
    const provider = billingProvider();
    if (provider === "paddle") return Boolean(plan.paddlePriceId);
    return provider !== null;
}

/**
 * Authoritative server-side plan price lookup (client NEVER sends price_id or amount).
 * Returns where to send the member: Paddle's checkout page, Stripe Checkout, the
 * dev checkout, or back to billing when a Paddle plan change needed no payment page.
 */
export async function createCheckoutSessionForPlan(input: {
    userId: string;
    userEmail: string;
    userName?: string | null;
    planCode: string;
    successUrl: string;
    cancelUrl: string;
    extAuthTxId?: string | null;
}): Promise<{ checkoutUrl: string; sessionId: string; isDevSimulated: boolean }> {
    const cfg = getQdbConfig();
    const plan = await entitlementRepository.findActivePlanByCode(input.planCode);

    if (!plan || Number(plan.price_cents) <= 0) {
        throw new Error(`Plan ${input.planCode} is not purchasable.`);
    }

    if (paddleReady()) {
        const started = await startPaddlePurchase({
            userId: input.userId,
            userEmail: input.userEmail,
            userName: input.userName ?? null,
            plan,
            extAuthTxId: input.extAuthTxId,
        });
        const billing = `${cfg.siteUrl}/quickdb/settings/billing`;
        switch (started.kind) {
            case "checkout":
                return {
                    checkoutUrl: paddleCheckoutUrl(cfg.siteUrl, started.transactionId),
                    sessionId: started.transactionId,
                    isDevSimulated: false,
                };
            case "switched":
                return { checkoutUrl: `${billing}?ok=plan_switched`, sessionId: "", isDevSimulated: false };
            case "same_plan":
                return { checkoutUrl: billing, sessionId: "", isDevSimulated: false };
            case "past_due":
                return { checkoutUrl: `${billing}?error=payment_past_due`, sessionId: "", isDevSimulated: false };
        }
    }

    if (cfg.stripeSecretKey) {
        const params = new URLSearchParams();
        params.set("mode", "subscription");
        params.set("customer_email", input.userEmail);
        params.set("success_url", input.successUrl);
        params.set("cancel_url", input.cancelUrl);
        params.set("metadata[user_id]", input.userId);
        params.set("metadata[plan_code]", plan.code);
        if (input.extAuthTxId) {
            params.set("metadata[ext_auth_tx_id]", input.extAuthTxId);
        }

        if (plan.stripe_price_id) {
            params.set("line_items[0][price]", plan.stripe_price_id);
        } else {
            params.set("line_items[0][price_data][currency]", plan.currency);
            params.set("line_items[0][price_data][unit_amount]", String(plan.price_cents));
            params.set("line_items[0][price_data][product_data][name]", `QuickDB ${plan.name}`);
            params.set(
                "line_items[0][price_data][recurring][interval]",
                plan.billing_interval === "year" ? "year" : "month",
            );
        }
        params.set("line_items[0][quantity]", "1");

        const session = await stripeRequest<{ id: string; url: string }>(
            "/v1/checkout/sessions",
            "POST",
            params,
        );
        return { checkoutUrl: session.url, sessionId: session.id, isDevSimulated: false };
    }

    if (!cfg.allowDevAuth) {
        throw new Error("Stripe billing is not configured.");
    }

    const sessionId = `cs_dev_${randomToken(18)}`;
    const record: DevCheckoutSessionRecord = {
        sessionId,
        userId: input.userId,
        planCode: plan.code,
        amountCents: Number(plan.price_cents),
        currency: plan.currency,
        extAuthTxId: input.extAuthTxId ?? null,
        planName: plan.name,
        billingInterval: plan.billing_interval,
        paid: false,
    };
    await kvSetEx(`dev_checkout:${sessionId}`, JSON.stringify(record), 1800);

    return {
        checkoutUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/dev-checkout?session_id=${encodeURIComponent(sessionId)}&cancel_url=${encodeURIComponent(input.cancelUrl)}`,
        sessionId,
        isDevSimulated: true,
    };
}

export async function markDevCheckoutPaid(sessionId: string, userId: string): Promise<boolean> {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) return false;
    const raw = await kvGetDel(`dev_checkout:${sessionId}`);
    if (!raw) return false;
    const record = JSON.parse(raw) as DevCheckoutSessionRecord;
    if (record.userId !== userId) return false;
    record.paid = true;
    await kvSetEx(`dev_checkout_done:${sessionId}`, JSON.stringify(record), 600);
    return true;
}

/**
 * Server-side Checkout Session verification. Never trusts query parameters alone.
 */
export async function verifyAndFulfillCheckoutSession(input: {
    sessionId: string;
    currentUserId: string;
}): Promise<
    | { ok: true; planCode: string; extAuthTxId: string | null }
    | { ok: false; message: string }
> {
    const cfg = getQdbConfig();

    // Paddle transactions come back here too (paddleCheckoutUrl's return).
    if (input.sessionId.startsWith("txn_")) {
        return verifyPaddleTransaction({ transactionId: input.sessionId, currentUserId: input.currentUserId });
    }

    if (input.sessionId.startsWith("cs_dev_")) {
        if (!cfg.allowDevAuth) {
            return { ok: false, message: "Dev checkout disabled in production." };
        }
        const raw = await kvGetDel(`dev_checkout_done:${input.sessionId}`);
        if (!raw) {
            return { ok: false, message: "Dev checkout session not found or not paid." };
        }
        const rec = JSON.parse(raw) as DevCheckoutSessionRecord;
        if (!rec.paid || rec.userId !== input.currentUserId) {
            return { ok: false, message: "Checkout ownership or payment check failed." };
        }
        await activatePaidPlanAndCompleteOnboarding({
            userId: input.currentUserId,
            planCode: rec.planCode,
            stripeCustomerId: `cus_dev_${input.currentUserId.slice(0, 8)}`,
            stripeSubscriptionId: `sub_dev_${randomToken(10)}`,
            stripePaymentIntentId: `pi_dev_${randomToken(10)}`,
            amountCents: rec.amountCents,
            currency: rec.currency,
        });
        return { ok: true, planCode: rec.planCode, extAuthTxId: rec.extAuthTxId };
    }

    if (!cfg.stripeSecretKey) {
        return { ok: false, message: "Stripe is not configured." };
    }

    const session = await stripeRequest<{
        id: string;
        payment_status?: string;
        customer?: string;
        subscription?: string | { id: string; current_period_end?: number };
        amount_total?: number;
        currency?: string;
        metadata?: {
            user_id?: string;
            plan_code?: string;
            ext_auth_tx_id?: string;
        };
    }>(`/v1/checkout/sessions/${encodeURIComponent(input.sessionId)}?expand[]=subscription`, "GET");

    if (session.payment_status !== "paid") {
        return { ok: false, message: "Stripe checkout payment is not completed yet." };
    }
    if (session.metadata?.user_id !== input.currentUserId) {
        return { ok: false, message: "Stripe session does not belong to current user." };
    }

    const planCode = (session.metadata?.plan_code || "").trim();
    const plan = planCode ? await findActivePlan(planCode) : null;
    if (!plan) {
        return { ok: false, message: "The purchased plan is no longer available. Contact support." };
    }
    const subId =
        typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id ?? null;
    const periodEnd =
        typeof session.subscription === "object" && session.subscription?.current_period_end
            ? new Date(session.subscription.current_period_end * 1000).toISOString()
            : null;

    await activatePaidPlanAndCompleteOnboarding({
        userId: input.currentUserId,
        planCode,
        stripeCustomerId: session.customer ?? null,
        stripeSubscriptionId: subId,
        amountCents: Number(session.amount_total ?? plan.priceCents),
        currency: session.currency || plan.currency,
        periodEndIso: periodEnd,
    });

    return {
        ok: true,
        planCode,
        extAuthTxId: session.metadata?.ext_auth_tx_id || null,
    };
}

export async function createBillingPortalUrl(input: {
    userId: string;
    returnUrl: string;
}): Promise<{ url: string; simulated: boolean }> {
    const cfg = getQdbConfig();
    if (paddleReady()) {
        const url = await createPaddlePortalUrl(input.userId);
        if (url) return { url, simulated: false };
    }
    const customerId = await billingRepository.findStripeCustomerId(input.userId);

    if (cfg.stripeSecretKey && customerId && !customerId.startsWith("cus_dev_")) {
        const params = new URLSearchParams({
            customer: customerId,
            return_url: input.returnUrl,
        });
        const portal = await stripeRequest<{ url: string }>(
            "/v1/billing_portal/sessions",
            "POST",
            params,
        );
        return { url: portal.url, simulated: false };
    }

    return { url: `${cfg.siteUrl}/quickdb/settings/billing`, simulated: true };
}

export async function cancelActiveSubscription(userId: string): Promise<boolean> {
    const cfg = getQdbConfig();
    if (paddleReady()) {
        const paddle = await cancelPaddleSubscription(userId);
        if (paddle !== null) return paddle;
    }
    const sub = await billingRepository.findActiveStripeSub(userId);
    if (!sub) return false;

    if (
        cfg.stripeSecretKey &&
        sub.stripe_subscription_id &&
        !sub.stripe_subscription_id.startsWith("sub_dev_")
    ) {
        await stripeRequest(
            `/v1/subscriptions/${encodeURIComponent(sub.stripe_subscription_id)}`,
            "POST",
            new URLSearchParams({ cancel_at_period_end: "true" }),
        );
    }

    await billingRepository.markCancelAtPeriodEnd(sub.id);
    await invalidateEntitlementCache(userId);
    return true;
}

export function verifyStripeWebhookSignature(
    rawBody: string,
    signatureHeader: string | null,
    secret: string,
): boolean {
    if (!signatureHeader || !secret) return false;
    const parts = signatureHeader.split(",").map(p => p.trim());
    let timestamp = "";
    const v1Sigs: string[] = [];

    for (const part of parts) {
        const [k, v] = part.split("=");
        if (k === "t" && v) timestamp = v;
        if (k === "v1" && v) v1Sigs.push(v);
    }

    if (!timestamp || v1Sigs.length === 0) return false;
    const tsNum = Number(timestamp);
    if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
        return false;
    }

    const signedPayload = `${timestamp}.${rawBody}`;
    const expected = hmacSha256Hex(secret, signedPayload);
    return v1Sigs.some(sig => timingSafeEqualStr(sig, expected));
}

export async function processStripeWebhook(input: {
    rawBody: string;
    signatureHeader: string | null;
}): Promise<{ ok: boolean; status: number; message: string }> {
    const cfg = getQdbConfig();
    if (!cfg.stripeWebhookSecret) {
        return { ok: false, status: 400, message: "Stripe webhook secret not configured." };
    }

    if (!verifyStripeWebhookSignature(input.rawBody, input.signatureHeader, cfg.stripeWebhookSecret)) {
        return { ok: false, status: 400, message: "Invalid Stripe signature." };
    }

    let event: {
        id: string;
        type: string;
        data?: { object?: Record<string, unknown> };
    };
    try {
        event = JSON.parse(input.rawBody);
    } catch {
        return { ok: false, status: 400, message: "Invalid JSON payload." };
    }

    if (!event.id || !event.type) {
        return { ok: false, status: 400, message: "Malformed Stripe event." };
    }

    const recorded = await billingRepository.recordWebhookEventIdempotent(
        event.id,
        event.type,
        String(event.data?.object?.id || ""),
    );
    if (!recorded) {
        return { ok: true, status: 200, message: "Duplicate event ignored." };
    }

    const obj = event.data?.object ?? {};
    try {
        if (event.type === "checkout.session.completed") {
            const meta = (obj.metadata as Record<string, string> | undefined) ?? {};
            const paidPlan = meta.plan_code ? await findActivePlan(meta.plan_code) : null;
            if (meta.user_id && paidPlan) {
                await activatePaidPlanAndCompleteOnboarding({
                    userId: meta.user_id,
                    planCode: paidPlan.code,
                    stripeCustomerId: typeof obj.customer === "string" ? obj.customer : null,
                    stripeSubscriptionId:
                        typeof obj.subscription === "string" ? obj.subscription : null,
                    amountCents: Number(obj.amount_total ?? paidPlan.priceCents),
                    currency: typeof obj.currency === "string" ? obj.currency : "usd",
                });
            }
        } else if (
            event.type === "customer.subscription.updated" ||
            event.type === "customer.subscription.deleted"
        ) {
            const stripeSubId = typeof obj.id === "string" ? obj.id : "";
            const newStatus =
                event.type === "customer.subscription.deleted"
                    ? "canceled"
                    : typeof obj.status === "string"
                      ? obj.status
                      : "active";
            const cancelAtEnd = Boolean(obj.cancel_at_period_end);
            const periodEndSec =
                typeof obj.current_period_end === "number" ? obj.current_period_end : null;

            const affectedUserIds = await withTransaction(async tx => {
                const subRows = await billingRepository.findSubscriptionByStripeIdForUpdate(
                    stripeSubId,
                    tx,
                );
                for (const s of subRows) {
                    await billingRepository.updateSubscriptionStripeState(
                        {
                            subId: s.id,
                            status: newStatus,
                            cancelAtPeriodEnd: cancelAtEnd,
                            periodEnd: periodEndSec ? new Date(periodEndSec * 1000) : null,
                        },
                        tx,
                    );
                }
                return subRows.map(r => r.user_id);
            });

            for (const uid of affectedUserIds) {
                await invalidateEntitlementCache(uid);
                if (newStatus === "canceled") {
                    await ensureFallbackPlan(uid);
                }
            }
        } else if (event.type === "invoice.payment_failed") {
            const stripeSubId = typeof obj.subscription === "string" ? obj.subscription : "";
            if (stripeSubId) {
                const affectedUserId = await billingRepository.markSubPastDueByStripeId(stripeSubId);
                if (affectedUserId) {
                    await invalidateEntitlementCache(affectedUserId);
                }
            }
        }
    } catch (err) {
        qdbLogger.error("stripe_webhook_processing_error", {
            eventId: event.id,
            message: err instanceof Error ? err.message : String(err),
        });
    }

    return { ok: true, status: 200, message: "Processed." };
}

export async function listUserPayments(userId: string) {
    return billingRepository.listPaymentsForUser(userId, 50);
}

/**
 * Whether paid plans can be bought at all: Paddle or Stripe is set up, or
 * development's simulated checkout is on (`billingProvider()`). Without it, pages show paid plans
 * as "Not on sale yet" and the checkout routes answer `payments_unavailable`,
 * instead of a button that fails with a server error.
 */
export function paymentsReady(): boolean {
    return billingProvider() !== null;
}

/** Whether a billing portal (card, billing details, invoices) can open for this member. */
export async function hasBillingPortal(userId: string): Promise<boolean> {
    if (paddleReady() && (await billingRepository.findPaddleCustomerId(userId))) return true;
    const customerId = await billingRepository.findStripeCustomerId(userId);
    return Boolean(getQdbConfig().stripeSecretKey && customerId && !customerId.startsWith("cus_dev_"));
}

function formatCents(cents: number, currency = "usd"): string {
    const amount = (cents / 100).toFixed(2);
    return currency.toLowerCase() === "usd" ? `$${amount}` : `${amount} ${currency.toUpperCase()}`;
}

export async function getBillingSummary(userId: string) {
    const cfg = getQdbConfig();
    const policy = await getPlatformPolicy();
    const visible = plansVisibleToMembers(policy);
    const [limits, plans, payments, trialEligible, stripeCustomerId, paddleCustomerId] = await Promise.all([
        getUserEffectivePlanLimits(userId),
        visible ? listPublicPlans() : Promise.resolve([]),
        billingRepository.listPaymentsForUser(userId, 20),
        isTrialEligible(userId),
        billingRepository.findStripeCustomerId(userId),
        billingRepository.findPaddleCustomerId(userId),
    ]);
    const paddleMember = paddleReady() && Boolean(paddleCustomerId);

    return {
        plan: limits.planCode,
        status: limits.status,
        plan_mode: policy.planMode,
        plans_visible: visible,
        trial_eligible: trialEligible,
        trial_days: policy.trial.days,
        trial_ends_at: limits.trialEndsAt,
        subscription: limits.subscriptionId
            ? {
                  id: limits.subscriptionId,
                  plan: limits.planCode,
                  plan_name: limits.planName,
                  status: limits.status,
                  provider: paddleMember ? "paddle" : stripeCustomerId ? "stripe" : "system",
                  package_code: limits.planCode,
                  package_name: limits.planName,
                  expires_at: limits.expiresAt,
                  current_period_end: limits.expiresAt,
                  cancel_at_period_end: limits.cancelAtPeriodEnd,
                  has_portal:
                      paddleMember ||
                      Boolean(cfg.stripeSecretKey && stripeCustomerId && !stripeCustomerId.startsWith("cus_dev_")),
              }
            : null,
        packages: plans.map(p => ({
            code: p.code,
            package_code: p.code,
            plan_code: p.code,
            plan_name: p.name,
            name: p.name,
            interval: p.billingInterval,
            interval_count: 1,
            price_cents: p.priceCents,
            price_display:
                p.priceCents === 0
                    ? "Free"
                    : `${formatCents(p.priceCents, p.currency)}/${p.billingInterval === "year" ? "yr" : "mo"}`,
            currency: p.currency,
            billing_interval: p.billingInterval,
            device_limit: p.deviceLimit,
            description: p.description,
            badge: p.badgeLabel,
            purchasable: p.priceCents > 0 && planOnSale(p),
        })),
        payments: payments.map(p => ({
            id: p.id,
            kind: "subscription",
            provider: p.paddle_transaction_id ? "paddle" : "stripe",
            amount_cents: Number(p.amount_cents),
            amount_display: formatCents(Number(p.amount_cents), p.currency),
            currency: p.currency,
            status: p.status,
            paid_at: toIso(p.paid_at),
            created_at: toIso(p.created_at) || new Date().toISOString(),
        })),
    };
}
