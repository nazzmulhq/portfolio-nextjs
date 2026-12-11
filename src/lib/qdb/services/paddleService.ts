import { getQdbConfig } from "../config";
import { hmacSha256Hex, randomUuid, timingSafeEqualStr } from "../crypto";
import { withTransaction } from "../db";
import { qdbLogger } from "../logger";
import { billingRepository, entitlementRepository, userRepository } from "../repositories";
import type { PlanRow } from "../repositories/entitlementRepository";
import { invalidateEntitlementCache } from "./entitlementService";
import { ensureFallbackPlan, syncUserEntitlementsFromPlan } from "./onboardingService";
import { recordAuditLog } from "./userService";

/**
 * Paddle Billing: Paddle is the Merchant of Record, so it charges the card,
 * handles tax and owns the subscription; QuickDB mirrors what Paddle reports.
 *
 *  1. Checkout: the server creates a transaction for the plan's Paddle price
 *     (customer + `custom_data.qdb_user_id`) and sends the member to
 *     /quickdb/checkout?_ptxn=<txn>, where Paddle.js opens the payment overlay.
 *     That page is also the account's "default payment link" in Paddle, which
 *     Paddle uses for its own links (for example, updating a card).
 *  2. After paying, the page goes to onboarding/step-3/complete?session_id=<txn>,
 *     which reads the transaction back from Paddle and switches the plan.
 *  3. Webhooks (/api/quickdb/webhooks/paddle) do the same for the sale, and keep
 *     renewals, plan changes, failed payments and cancellations in step.
 * A sale is recorded once per transaction (payments.paddle_transaction_id is
 * unique), so 2 and 3 can both run. Paddle ids live in their own columns
 * (migration 0013).
 */

/** Paddle price ids: pri_ plus a lowercase ULID. */
export const PADDLE_PRICE_ID_RE = /^pri_[a-z0-9]{10,40}$/;
/** Our page that opens Paddle's checkout; set it as Paddle's default payment link. */
export const PADDLE_CHECKOUT_PATH = "/quickdb/checkout";
/** Where Paddle sends notifications (webhooks/paddle/route.ts). */
export const PADDLE_WEBHOOK_PATH = "/api/quickdb/webhooks/paddle";
/** Accepted clock difference on webhook signatures. Event ids are also deduplicated. */
const SIGNATURE_TOLERANCE_SECONDS = 300;

/** Paddle sells the plans once both the server key and the Paddle.js token are set. */
export function paddleReady(): boolean {
    const cfg = getQdbConfig();
    return Boolean(cfg.paddleApiKey && cfg.paddleClientToken);
}

export function paddleApiBase(environment: "sandbox" | "production"): string {
    return environment === "sandbox" ? "https://sandbox-api.paddle.com" : "https://api.paddle.com";
}

export class PaddleApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly code: string | null,
    ) {
        super(message);
        this.name = "PaddleApiError";
    }
}

export async function paddleRequest<T>(path: string, method: "GET" | "POST" | "PATCH", body?: unknown): Promise<T> {
    const cfg = getQdbConfig();
    if (!cfg.paddleApiKey) throw new Error("Paddle is not configured.");
    const res = await fetch(`${paddleApiBase(cfg.paddleEnvironment)}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${cfg.paddleApiKey}`,
            "Content-Type": "application/json",
            "Paddle-Version": "1",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { data?: unknown; error?: { code?: string; detail?: string } };
    if (!res.ok) {
        throw new PaddleApiError(
            json.error?.detail || `Paddle API error (${res.status})`,
            res.status,
            json.error?.code ?? null,
        );
    }
    return json as T;
}

/* ── Paddle entities (the fields QuickDB reads) ── */

interface PaddleItem {
    price?: { id?: string } | null;
    price_id?: string;
}

export interface PaddleTransaction {
    id: string;
    status?: string;
    customer_id?: string | null;
    subscription_id?: string | null;
    currency_code?: string;
    custom_data?: Record<string, unknown> | null;
    items?: PaddleItem[];
    details?: { totals?: { total?: string } } | null;
    billing_period?: { starts_at?: string; ends_at?: string } | null;
}

export interface PaddleSubscription {
    id: string;
    status?: string;
    customer_id?: string | null;
    transaction_id?: string | null;
    items?: PaddleItem[];
    current_billing_period?: { starts_at?: string; ends_at?: string } | null;
    scheduled_change?: { action?: string; effective_at?: string } | null;
    custom_data?: Record<string, unknown> | null;
}

const firstPriceId = (items: PaddleItem[] | undefined): string | null =>
    items?.map(i => i.price?.id || i.price_id || "").find(Boolean) || null;

const toDate = (iso: string | undefined | null): Date | null => {
    if (!iso) return null;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
};

const customString = (data: Record<string, unknown> | null | undefined, key: string): string | null => {
    const v = data?.[key];
    return typeof v === "string" && v.trim() ? v.trim() : null;
};

/** Paddle's subscription statuses map one to one; only active and trialing open tools. */
export function mapPaddleStatus(status: string | undefined): string {
    switch (status) {
        case "active":
        case "trialing":
        case "past_due":
        case "paused":
        case "canceled":
            return status;
        default:
            return "active";
    }
}

/* ── Webhook signatures ── */

/**
 * `Paddle-Signature: ts=<unix seconds>;h1=<hex>` (more than one h1 while a
 * secret rotates). The signed text is `<ts>:<raw body>`, HMAC-SHA256 with the
 * notification destination's secret.
 */
export function verifyPaddleSignature(
    rawBody: string,
    header: string | null,
    secret: string,
    nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
    if (!header || !secret) return false;
    let ts = "";
    const h1: string[] = [];
    for (const part of header.split(";")) {
        const at = part.indexOf("=");
        if (at < 0) continue;
        const k = part.slice(0, at).trim();
        const v = part.slice(at + 1).trim();
        if (k === "ts") ts = v;
        if (k === "h1" && v) h1.push(v);
    }
    const tsNum = Number(ts);
    if (!ts || !Number.isInteger(tsNum) || h1.length === 0) return false;
    if (Math.abs(nowSeconds - tsNum) > SIGNATURE_TOLERANCE_SECONDS) return false;
    const expected = hmacSha256Hex(secret, `${ts}:${rawBody}`);
    return h1.some(sig => timingSafeEqualStr(sig, expected));
}

/* ── Customers and checkout ── */

const CTM_RE = /ctm_[a-z0-9]+/;

async function findOrCreateCustomer(userId: string, email: string, name: string | null): Promise<string> {
    const known = await billingRepository.findPaddleCustomerId(userId);
    if (known) return known;
    try {
        const created = await paddleRequest<{ data: { id: string } }>("/customers", "POST", {
            email,
            ...(name ? { name } : {}),
            custom_data: { qdb_user_id: userId },
        });
        return created.data.id;
    } catch (err) {
        if (!(err instanceof PaddleApiError) || err.code !== "customer_already_exists") throw err;
        // Paddle names the existing customer in the message; list by email if it doesn't.
        const fromDetail = err.message.match(CTM_RE)?.[0];
        if (fromDetail) return fromDetail;
        const list = await paddleRequest<{ data: { id: string }[] }>(
            `/customers?email=${encodeURIComponent(email)}&status=active,archived`,
            "GET",
        );
        const id = list.data[0]?.id;
        if (!id) throw err;
        return id;
    }
}

/**
 * Starts a purchase of `plan`. A member who already pays through Paddle gets
 * their subscription switched to the new price (prorated) instead of a second
 * subscription; one whose renewal failed must fix the payment first.
 */
export async function startPaddlePurchase(input: {
    userId: string;
    userEmail: string;
    userName: string | null;
    plan: PlanRow;
    extAuthTxId?: string | null;
}): Promise<
    | { kind: "checkout"; transactionId: string }
    | { kind: "switched" }
    | { kind: "same_plan" }
    | { kind: "past_due" }
> {
    if (!input.plan.paddle_price_id) {
        throw new Error(`Plan ${input.plan.code} has no Paddle price.`);
    }
    const current = await billingRepository.findActivePaddleSub(input.userId);
    if (current?.status === "past_due") return { kind: "past_due" };
    if (current) {
        if (current.plan_id === input.plan.id) return { kind: "same_plan" };
        const subPath = `/subscriptions/${encodeURIComponent(current.paddle_subscription_id)}`;
        if (current.cancel_at_period_end === true || current.cancel_at_period_end === 1) {
            // A scheduled cancellation blocks item changes; switching plans means staying.
            await paddleRequest(subPath, "PATCH", { scheduled_change: null });
        }
        const updated = await paddleRequest<{ data: PaddleSubscription }>(subPath, "PATCH", {
            items: [{ price_id: input.plan.paddle_price_id, quantity: 1 }],
            proration_billing_mode: "prorated_immediately",
            on_payment_failure: "prevent_change",
        });
        await syncPaddleSubscription(updated.data);
        return { kind: "switched" };
    }

    const customerId = await findOrCreateCustomer(input.userId, input.userEmail, input.userName);
    const txn = await paddleRequest<{ data: { id: string } }>("/transactions", "POST", {
        items: [{ price_id: input.plan.paddle_price_id, quantity: 1 }],
        customer_id: customerId,
        collection_mode: "automatic",
        custom_data: {
            qdb_user_id: input.userId,
            qdb_plan_code: input.plan.code,
            ...(input.extAuthTxId ? { qdb_ext_auth_tx_id: input.extAuthTxId } : {}),
        },
    });
    return { kind: "checkout", transactionId: txn.data.id };
}

/** Where a member pays for `transactionId`: our page, which opens Paddle's overlay. */
export function paddleCheckoutUrl(siteUrl: string, transactionId: string): string {
    // `qdb=1` marks a purchase we started, so the page returns to the plan check
    // afterwards; Paddle's own links to this page (card updates) don't carry it.
    return `${siteUrl}${PADDLE_CHECKOUT_PATH}?_ptxn=${encodeURIComponent(transactionId)}&qdb=1`;
}

/* ── Recording sales and subscription changes ── */

/**
 * Records a paid Paddle transaction: the first sale starts a subscription row
 * (and finishes onboarding), a renewal or a plan change's charge extends it.
 * Safe to call twice for the same transaction.
 */
export async function fulfillPaddleTransaction(
    txn: PaddleTransaction,
): Promise<{ ok: true; userId: string; planCode: string | null } | { ok: false; reason: string }> {
    const priceId = firstPriceId(txn.items);
    const amountCents = Number.parseInt(txn.details?.totals?.total ?? "", 10);
    const currency = (txn.currency_code || "usd").toLowerCase();

    const outcome = await withTransaction(async tx => {
        let userId = customString(txn.custom_data, "qdb_user_id");
        if (!userId && txn.subscription_id) {
            userId = (await billingRepository.findSubscriptionByPaddleId(txn.subscription_id, tx))?.user_id ?? null;
        }
        if (!userId && txn.customer_id) {
            userId = await billingRepository.findUserIdByPaddleCustomer(txn.customer_id, tx);
        }
        if (!userId) return { ok: false as const, reason: "no QuickDB member for this transaction" };
        // One member's billing changes run one at a time (return page vs. webhook).
        if (!(await userRepository.findByIdForUpdate(userId, tx))) {
            return { ok: false as const, reason: "member not found" };
        }

        const recorded = await billingRepository.findPaymentByPaddleTxn(txn.id, tx);
        if (recorded) {
            if (recorded.subscription_id) {
                await billingRepository.linkPaddleIds(
                    {
                        subId: recorded.subscription_id,
                        paddleCustomerId: txn.customer_id ?? null,
                        paddleSubscriptionId: txn.subscription_id ?? null,
                    },
                    tx,
                );
            }
            return { ok: true as const, userId, planCode: null, isNew: false };
        }

        const periodStart = toDate(txn.billing_period?.starts_at);
        const existing = txn.subscription_id
            ? await billingRepository.findSubscriptionByPaddleId(txn.subscription_id, tx)
            : null;
        if (existing) {
            // A renewal, or the prorated charge for a plan change. The plan stays
            // what the subscription says (subscription.updated sets it): a
            // proration transaction also lists the old price, as a credit.
            const periodEnd = toDate(txn.billing_period?.ends_at);
            await billingRepository.updatePaddleSubscriptionState(
                {
                    subId: existing.id,
                    status: "active",
                    planId: existing.plan_id,
                    cancelAtPeriodEnd: null,
                    periodStart,
                    periodEnd,
                },
                tx,
            );
            await billingRepository.insertPaddlePayment(
                {
                    userId,
                    subscriptionId: existing.id,
                    transactionId: txn.id,
                    amountCents: Number.isFinite(amountCents) ? amountCents : 0,
                    currency,
                    status: "paid",
                },
                tx,
            );
            if (periodEnd) await syncUserEntitlementsFromPlan(tx, userId, existing.plan_id, "plan", periodEnd);
            return { ok: true as const, userId, planCode: null, isNew: false };
        }

        const codeFromData = customString(txn.custom_data, "qdb_plan_code");
        const plan =
            (priceId ? await entitlementRepository.findActivePlanByPaddlePriceId(priceId, tx) : null) ??
            (codeFromData ? await entitlementRepository.findActivePlanByCode(codeFromData, tx) : null);
        if (!plan) return { ok: false as const, reason: `no active plan sells ${priceId ?? "this price"}` };
        const periodEnd =
            toDate(txn.billing_period?.ends_at) ??
            new Date(Date.now() + (plan.billing_interval === "year" ? 366 : 31) * 86_400_000);
        const paid = {
            userId,
            transactionId: txn.id,
            amountCents: Number.isFinite(amountCents) ? amountCents : Number(plan.price_cents),
            currency,
            status: "paid",
        };

        await entitlementRepository.cancelActiveSubscriptions(userId, tx);
        const subId = randomUuid();
        await billingRepository.insertPaddleSubscription(
            {
                id: subId,
                userId,
                planId: plan.id,
                paddleCustomerId: txn.customer_id ?? null,
                paddleSubscriptionId: txn.subscription_id ?? null,
                status: "active",
                periodStart,
                periodEnd,
            },
            tx,
        );
        await billingRepository.insertPaddlePayment({ ...paid, subscriptionId: subId }, tx);
        await syncUserEntitlementsFromPlan(tx, userId, plan.id, "plan", periodEnd);
        await userRepository.markOnboardingCompleted(userId, tx);
        return { ok: true as const, userId, planCode: plan.code, isNew: true };
    });

    if (!outcome.ok) return outcome;
    await invalidateEntitlementCache(outcome.userId);
    if (outcome.isNew) {
        await recordAuditLog({
            actorUserId: outcome.userId,
            targetUserId: outcome.userId,
            action: "SUBSCRIPTION_ACTIVATED",
            resourceType: "subscriptions",
            details: { plan_code: outcome.planCode, provider: "paddle", transaction_id: txn.id },
        });
    }
    return { ok: true, userId: outcome.userId, planCode: outcome.planCode };
}

/**
 * Mirrors a Paddle subscription (status, plan, period, scheduled cancel). A
 * subscription QuickDB hasn't recorded a sale for yet is left alone: the
 * transaction that created it brings its id along.
 */
export async function syncPaddleSubscription(sub: PaddleSubscription): Promise<{ userId: string; status: string } | null> {
    const outcome = await withTransaction(async tx => {
        let row = await billingRepository.findSubscriptionByPaddleId(sub.id, tx);
        if (!row && sub.transaction_id) {
            const sale = await billingRepository.findPaymentByPaddleTxn(sub.transaction_id, tx);
            if (sale?.subscription_id) {
                await billingRepository.linkPaddleIds(
                    { subId: sale.subscription_id, paddleCustomerId: sub.customer_id ?? null, paddleSubscriptionId: sub.id },
                    tx,
                );
                row = await billingRepository.findSubscriptionByIdForUpdate(sale.subscription_id, tx);
            }
        }
        if (!row) return null;

        const priceId = firstPriceId(sub.items);
        const plan = priceId ? await entitlementRepository.findActivePlanByPaddlePriceId(priceId, tx) : null;
        const planId = plan?.id ?? row.plan_id;
        const status = mapPaddleStatus(sub.status);
        // The period only moves forward: Paddle may deliver an older event after
        // a newer one, and the tools' expiry follows the period.
        const reportedEnd = toDate(sub.current_billing_period?.ends_at);
        const knownEnd = row.current_period_end ? new Date(row.current_period_end) : null;
        const newer =
            reportedEnd !== null && (!knownEnd || Number.isNaN(knownEnd.getTime()) || reportedEnd >= knownEnd);
        await billingRepository.updatePaddleSubscriptionState(
            {
                subId: row.id,
                status,
                planId,
                cancelAtPeriodEnd: sub.scheduled_change?.action === "cancel",
                periodStart: newer ? toDate(sub.current_billing_period?.starts_at) : null,
                periodEnd: newer ? reportedEnd : null,
            },
            tx,
        );
        // Tools follow a plan change, and a renewal (or a recovered payment) moves their expiry.
        const live = status === "active" || status === "trialing";
        if (planId !== row.plan_id || (live && newer)) {
            await syncUserEntitlementsFromPlan(tx, row.user_id, planId, "plan", newer ? reportedEnd : knownEnd);
        }
        return { userId: row.user_id, status };
    });

    if (!outcome) return null;
    await invalidateEntitlementCache(outcome.userId);
    if (outcome.status === "canceled") {
        await ensureFallbackPlan(outcome.userId);
    }
    return outcome;
}

/* ── The checkout return page ── */

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Reads a transaction back from Paddle after its checkout says it was paid, and
 * records it for the member who started it. Paddle can take a moment to mark
 * the transaction paid, so it is read up to three times.
 */
export async function verifyPaddleTransaction(input: {
    transactionId: string;
    currentUserId: string;
}): Promise<{ ok: true; planCode: string; extAuthTxId: string | null } | { ok: false; message: string }> {
    if (!paddleReady()) return { ok: false, message: "Online payment isn't set up." };
    let txn: PaddleTransaction | null = null;
    try {
        for (let attempt = 0; attempt < 3; attempt++) {
            const res = await paddleRequest<{ data: PaddleTransaction }>(
                `/transactions/${encodeURIComponent(input.transactionId)}`,
                "GET",
            );
            txn = res.data;
            if (txn.status === "paid" || txn.status === "completed") break;
            if (attempt < 2) await wait(1500);
        }
    } catch (err) {
        if (err instanceof PaddleApiError && err.status === 404) {
            return { ok: false, message: "Paddle has no record of that payment." };
        }
        qdbLogger.error("paddle_transaction_read_failed", {
            message: err instanceof Error ? err.message : String(err),
        });
        return { ok: false, message: "We couldn't reach Paddle to check the payment. Try again in a minute." };
    }
    if (!txn) return { ok: false, message: "Paddle didn't return that payment." };
    if (customString(txn.custom_data, "qdb_user_id") !== input.currentUserId) {
        return { ok: false, message: "That payment belongs to another account." };
    }
    if (txn.status !== "paid" && txn.status !== "completed") {
        return {
            ok: false,
            message: "Paddle hasn't confirmed the payment yet. Your plan switches as soon as it does.",
        };
    }
    const done = await fulfillPaddleTransaction(txn);
    if (!done.ok) return { ok: false, message: `We couldn't record the payment: ${done.reason}.` };
    return {
        ok: true,
        planCode: done.planCode ?? customString(txn.custom_data, "qdb_plan_code") ?? "",
        extAuthTxId: customString(txn.custom_data, "qdb_ext_auth_tx_id"),
    };
}

/* ── Managing a subscription ── */

/** Cancels at the end of the paid period. null: the member has no Paddle subscription. */
export async function cancelPaddleSubscription(userId: string): Promise<boolean | null> {
    const sub = await billingRepository.findActivePaddleSub(userId);
    if (!sub) return null;
    await paddleRequest(`/subscriptions/${encodeURIComponent(sub.paddle_subscription_id)}/cancel`, "POST", {
        effective_from: "next_billing_period",
    });
    await billingRepository.markCancelAtPeriodEndValue(sub.id, true);
    await invalidateEntitlementCache(userId);
    return true;
}

/** Paddle's customer portal (card, invoices, cancel), or null without a Paddle customer. */
export async function createPaddlePortalUrl(userId: string): Promise<string | null> {
    const customerId = await billingRepository.findPaddleCustomerId(userId);
    if (!customerId) return null;
    const sub = await billingRepository.findActivePaddleSub(userId);
    const res = await paddleRequest<{ data: { urls: { general: { overview: string } } } }>(
        `/customers/${encodeURIComponent(customerId)}/portal-sessions`,
        "POST",
        { subscription_ids: sub ? [sub.paddle_subscription_id] : [] },
    );
    return res.data.urls.general.overview;
}

/* ── Admin: checking a plan's Paddle price ── */

interface PaddlePrice {
    id: string;
    status?: string;
    unit_price?: { amount?: string; currency_code?: string };
    billing_cycle?: { interval?: string; frequency?: number } | null;
}

/** Why `price` can't sell `plan` (amount, currency, interval), or null when it matches. */
export function paddlePriceMismatch(
    price: PaddlePrice,
    plan: { priceCents: number; currency: string; billingInterval: string },
): string | null {
    if (price.status === "archived") return "That Paddle price is archived.";
    const currency = (price.unit_price?.currency_code || "").toLowerCase();
    if (currency !== plan.currency.toLowerCase()) {
        return `The Paddle price is in ${currency.toUpperCase() || "another currency"}, the plan in ${plan.currency.toUpperCase()}.`;
    }
    if (price.unit_price?.amount !== String(plan.priceCents)) {
        const paddleAmount = (Number(price.unit_price?.amount) / 100).toFixed(2);
        return `Paddle charges ${paddleAmount} for that price, but the plan shows ${(plan.priceCents / 100).toFixed(2)}. Make them match.`;
    }
    const cycle = price.billing_cycle;
    if (!cycle || cycle.interval !== plan.billingInterval || cycle.frequency !== 1) {
        return `That Paddle price doesn't renew every ${plan.billingInterval}, like the plan.`;
    }
    return null;
}

/** Checks a plan's Paddle price against Paddle before it's saved. null = fine (or Paddle isn't set up). */
export async function checkPaddlePrice(
    priceId: string,
    plan: { priceCents: number; currency: string; billingInterval: string },
): Promise<string | null> {
    if (!getQdbConfig().paddleApiKey) return null;
    try {
        const res = await paddleRequest<{ data: PaddlePrice }>(`/prices/${encodeURIComponent(priceId)}`, "GET");
        return paddlePriceMismatch(res.data, plan);
    } catch (err) {
        if (err instanceof PaddleApiError && err.status === 404) return `Paddle has no price ${priceId}.`;
        return `Couldn't check the price with Paddle: ${err instanceof Error ? err.message : String(err)}`;
    }
}

/* ── Webhooks ── */

/** A Paddle notification destination (the fields QuickDB reads). */
export interface PaddleNotificationSetting {
    id: string;
    type?: string;
    destination?: string;
    active?: boolean;
    endpoint_secret_key?: string;
    subscribed_events?: { name?: string }[];
}

const sameUrl = (a: string | undefined, b: string) => (a ?? "").replace(/\/+$/, "") === b.replace(/\/+$/, "");

/** The destination that points at this site's webhook route, active ones first. */
export async function findPaddleWebhookDestination(): Promise<PaddleNotificationSetting | null> {
    const url = `${getQdbConfig().siteUrl}${PADDLE_WEBHOOK_PATH}`;
    const res = await paddleRequest<{ data: PaddleNotificationSetting[] }>("/notification-settings", "GET");
    const mine = res.data.filter(n => n.type === "url" && sameUrl(n.destination, url));
    return mine.find(n => n.active) ?? mine[0] ?? null;
}

/**
 * Without QUICKDB_PADDLE_WEBHOOK_SECRET the secret is read from Paddle (the
 * destination for this site's webhook URL), cached for ten minutes. A
 * signature that fails re-reads it at most once a minute, in case the secret
 * was rotated, so forged requests can't make us call Paddle more than that.
 */
const SECRET_TTL_MS = 10 * 60_000;
const SECRET_REFRESH_GAP_MS = 60_000;
let webhookSecretCache: { secret: string | null; at: number } | null = null;

async function paddleWebhookSecret(refresh: boolean): Promise<string | null> {
    const cfg = getQdbConfig();
    if (cfg.paddleWebhookSecret) return cfg.paddleWebhookSecret;
    if (!cfg.paddleApiKey) return null;
    const now = Date.now();
    const cached = webhookSecretCache;
    if (cached && now - cached.at < (refresh ? SECRET_REFRESH_GAP_MS : SECRET_TTL_MS)) return cached.secret;
    try {
        const dest = await findPaddleWebhookDestination();
        webhookSecretCache = { secret: dest?.endpoint_secret_key || null, at: now };
    } catch (err) {
        qdbLogger.warn("paddle_webhook_secret_lookup_failed", {
            message: err instanceof Error ? err.message : String(err),
        });
        // Keep a secret we already had; Paddle retries the delivery either way.
        webhookSecretCache = { secret: cached?.secret ?? null, at: now };
    }
    return webhookSecretCache.secret;
}

const SUBSCRIPTION_EVENTS = new Set([
    "subscription.created",
    "subscription.activated",
    "subscription.updated",
    "subscription.trialing",
    "subscription.past_due",
    "subscription.paused",
    "subscription.resumed",
    "subscription.canceled",
]);

/**
 * Verifies and applies one Paddle notification. A failure answers 500 so Paddle
 * retries; an event already applied answers 200.
 */
export async function processPaddleWebhook(input: {
    rawBody: string;
    signatureHeader: string | null;
}): Promise<{ ok: boolean; status: number; message: string }> {
    let secret = await paddleWebhookSecret(false);
    if (!secret) {
        return { ok: false, status: 400, message: "Paddle webhook secret not configured." };
    }
    let verified = verifyPaddleSignature(input.rawBody, input.signatureHeader, secret);
    if (!verified && !getQdbConfig().paddleWebhookSecret) {
        secret = await paddleWebhookSecret(true);
        verified = Boolean(secret) && verifyPaddleSignature(input.rawBody, input.signatureHeader, secret as string);
    }
    if (!verified) {
        return { ok: false, status: 400, message: "Invalid Paddle signature." };
    }

    let event: { event_id?: string; event_type?: string; occurred_at?: string; data?: Record<string, unknown> };
    try {
        event = JSON.parse(input.rawBody);
    } catch {
        return { ok: false, status: 400, message: "Invalid JSON payload." };
    }
    const eventId = event.event_id;
    const type = event.event_type;
    if (!eventId || !type || !event.data || typeof event.data.id !== "string") {
        return { ok: false, status: 400, message: "Malformed Paddle event." };
    }
    if (await billingRepository.isPaddleEventProcessed(eventId)) {
        return { ok: true, status: 200, message: "Duplicate event ignored." };
    }

    try {
        if (type === "transaction.completed" || type === "transaction.paid") {
            const done = await fulfillPaddleTransaction(event.data as unknown as PaddleTransaction);
            if (!done.ok) {
                qdbLogger.warn("paddle_transaction_skipped", { eventId, reason: done.reason });
            }
        } else if (SUBSCRIPTION_EVENTS.has(type)) {
            await syncPaddleSubscription(event.data as unknown as PaddleSubscription);
        }
    } catch (err) {
        qdbLogger.error("paddle_webhook_processing_error", {
            eventId,
            eventType: type,
            message: err instanceof Error ? err.message : String(err),
        });
        return { ok: false, status: 500, message: "Processing failed; Paddle will retry." };
    }

    await billingRepository.recordPaddleEvent(eventId, type, event.occurred_at ?? null);
    return { ok: true, status: 200, message: "Processed." };
}
