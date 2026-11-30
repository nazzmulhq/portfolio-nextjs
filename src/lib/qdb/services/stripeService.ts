import { getQdbConfig } from "../config";
import { hmacSha256Hex, randomToken, randomUuid, timingSafeEqualStr } from "../crypto";
import { executeSql, queryOne, queryRows, withTransaction } from "../db";
import { qdbLogger } from "../logger";
import { kvGetDel, kvSetEx } from "../redis";
import { invalidateEntitlementCache } from "./entitlementService";
import { activatePaidPlanAndCompleteOnboarding } from "./onboardingService";

interface DevCheckoutSessionRecord {
    sessionId: string;
    userId: string;
    planCode: "pro" | "enterprise";
    amountCents: number;
    currency: string;
    extAuthTxId: string | null;
    paid: boolean;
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
 * Authoritative server-side plan price lookup (client NEVER sends price_id or amount).
 */
export async function createCheckoutSessionForPlan(input: {
    userId: string;
    userEmail: string;
    planCode: "pro" | "enterprise";
    successUrl: string;
    cancelUrl: string;
    extAuthTxId?: string | null;
}): Promise<{ checkoutUrl: string; sessionId: string; isDevSimulated: boolean }> {
    const cfg = getQdbConfig();
    const plan = await queryOne<{
        id: string;
        code: "pro" | "enterprise";
        name: string;
        price_cents: number;
        currency: string;
        billing_interval: string;
        stripe_price_id: string | null;
    }>(
        `SELECT id, code, name, price_cents, currency, billing_interval, stripe_price_id
         FROM subscription_plans
         WHERE code = ? AND is_active = TRUE`,
        [input.planCode],
    );

    if (!plan) {
        throw new Error(`Plan ${input.planCode} not found.`);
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
            params.set("line_items[0][price_data][recurring][interval]", "month");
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
    ipAddress?: string;
}): Promise<
    | { ok: true; planCode: "pro" | "enterprise"; extAuthTxId: string | null }
    | { ok: false; message: string }
> {
    const cfg = getQdbConfig();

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
            ipAddress: input.ipAddress,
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

    const planCode =
        session.metadata?.plan_code === "enterprise" ? "enterprise" : "pro";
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
        amountCents: Number(session.amount_total ?? 1900),
        currency: session.currency || "usd",
        periodEndIso: periodEnd,
        ipAddress: input.ipAddress,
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
    const sub = await queryOne<{ stripe_customer_id: string | null }>(
        `SELECT stripe_customer_id FROM subscriptions WHERE user_id = ? AND stripe_customer_id IS NOT NULL ORDER BY updated_at DESC LIMIT 1`,
        [input.userId],
    );

    if (cfg.stripeSecretKey && sub?.stripe_customer_id && !sub.stripe_customer_id.startsWith("cus_dev_")) {
        const params = new URLSearchParams({
            customer: sub.stripe_customer_id,
            return_url: input.returnUrl,
        });
        const portal = await stripeRequest<{ url: string }>(
            "/v1/billing_portal/sessions",
            "POST",
            params,
        );
        return { url: portal.url, simulated: false };
    }

    return { url: `${cfg.siteUrl}/quickdb/admin/settings/billing`, simulated: true };
}

export async function cancelActiveSubscription(userId: string): Promise<boolean> {
    const cfg = getQdbConfig();
    const sub = await queryOne<{ id: string; stripe_subscription_id: string | null }>(
        `SELECT id, stripe_subscription_id FROM subscriptions WHERE user_id = ? AND status IN ('active', 'trialing') ORDER BY updated_at DESC LIMIT 1`,
        [userId],
    );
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

    await executeSql(
        `UPDATE subscriptions SET cancel_at_period_end = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [sub.id],
    );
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

    // Idempotent event gate via UNIQUE constraint on stripe_event_id
    try {
        await executeSql(
            `INSERT INTO stripe_webhook_events (id, stripe_event_id, event_type, processed_at, status, payload_reference)
             VALUES (?, ?, ?, UTC_TIMESTAMP(6), 'processed', ?)`,
            [randomUuid(), event.id, event.type, String(event.data?.object?.id || "")],
        );
    } catch {
        // Duplicate delivery -> safely ignore
        return { ok: true, status: 200, message: "Duplicate event ignored." };
    }

    const obj = event.data?.object ?? {};
    try {
        if (event.type === "checkout.session.completed") {
            const meta = (obj.metadata as Record<string, string> | undefined) ?? {};
            if (meta.user_id && (meta.plan_code === "pro" || meta.plan_code === "enterprise")) {
                await activatePaidPlanAndCompleteOnboarding({
                    userId: meta.user_id,
                    planCode: meta.plan_code,
                    stripeCustomerId: typeof obj.customer === "string" ? obj.customer : null,
                    stripeSubscriptionId:
                        typeof obj.subscription === "string" ? obj.subscription : null,
                    amountCents: Number(obj.amount_total ?? 1900),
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
                const subRows = await tx.queryRows<{ id: string; user_id: string }>(
                    `SELECT id, user_id FROM subscriptions WHERE stripe_subscription_id = ? FOR UPDATE`,
                    [stripeSubId],
                );
                for (const s of subRows) {
                    await tx.executeSql(
                        `UPDATE subscriptions
                         SET status = ?, cancel_at_period_end = ?,
                             current_period_end = COALESCE(?, current_period_end),
                             updated_at = UTC_TIMESTAMP(6)
                         WHERE id = ?`,
                        [
                            newStatus,
                            cancelAtEnd,
                            periodEndSec ? new Date(periodEndSec * 1000) : null,
                            s.id,
                        ],
                    );
                }
                return subRows.map(r => r.user_id);
            });

            for (const uid of affectedUserIds) {
                await invalidateEntitlementCache(uid);
            }
        } else if (event.type === "invoice.payment_failed") {
            const stripeSubId = typeof obj.subscription === "string" ? obj.subscription : "";
            if (stripeSubId) {
                const sub = await queryOne<{ user_id: string }>(
                    `SELECT user_id FROM subscriptions WHERE stripe_subscription_id = ?`,
                    [stripeSubId],
                );
                if (sub) {
                    await executeSql(
                        `UPDATE subscriptions SET status = 'past_due', updated_at = UTC_TIMESTAMP(6) WHERE stripe_subscription_id = ?`,
                        [stripeSubId],
                    );
                    await invalidateEntitlementCache(sub.user_id);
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
    return queryRows<{
        id: string;
        amount_cents: number;
        currency: string;
        status: string;
        paid_at: Date | string | null;
        created_at: Date | string;
    }>(
        `SELECT id, amount_cents, currency, status, paid_at, created_at
         FROM payments
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId],
    );
}
