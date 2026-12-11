import { getQdbConfig } from "../config";
import { adminRepository } from "../repositories";
import { invalidatePlanCatalogCache } from "./entitlementService";
import {
    checkPaddlePrice,
    findPaddleWebhookDestination,
    PADDLE_CHECKOUT_PATH,
    PADDLE_WEBHOOK_PATH,
    PaddleApiError,
    paddleRequest,
    type PaddleNotificationSetting,
} from "./paddleService";
import { recordAuditLog } from "./userService";

/**
 * The admin's "Paddle setup" checklist (admin Plans → Paddle setup). With the
 * API key and the client-side token in the environment, everything else is
 * done from the portal through Paddle's API: the default payment link, the
 * notification destination (whose secret the webhook reads back from Paddle)
 * and a product and price for each paid plan.
 */

/** The notifications paddleService.processPaddleWebhook handles. */
export const PADDLE_EVENTS = [
    "transaction.completed",
    "transaction.paid",
    "subscription.created",
    "subscription.activated",
    "subscription.updated",
    "subscription.trialing",
    "subscription.past_due",
    "subscription.paused",
    "subscription.resumed",
    "subscription.canceled",
] as const;

/** What the API key needs (write includes read in Paddle). */
export const PADDLE_KEY_PERMISSIONS = [
    "product.write",
    "price.write",
    "customer.write",
    "transaction.write",
    "subscription.write",
    "customer_portal_session.write",
    "notification_setting.write",
    "checkout_settings.write",
] as const;

type Check<T> = { ok: true; value: T } | { ok: false; message: string };

export interface PaddleSetupPlan {
    id: string;
    name: string;
    priceCents: number;
    currency: string;
    billingInterval: string;
    isPublic: boolean;
    paddlePriceId: string | null;
}

export interface PaddleSetupStatus {
    environment: "sandbox" | "production";
    apiKeySet: boolean;
    clientTokenSet: boolean;
    /** A test_ token with a sandbox key, live_ with a live one. */
    clientTokenMatches: boolean;
    webhookSecretInEnv: boolean;
    /** null while there's no API key to check with. */
    api: Check<null> | null;
    paymentLink: Check<{ expected: string; current: string | null }> | null;
    webhook: Check<{
        expected: string;
        id: string | null;
        active: boolean;
        missingEvents: string[];
        /** Whether QUICKDB_PADDLE_WEBHOOK_SECRET equals the destination's secret; null when unset. */
        envSecretMatches: boolean | null;
    }> | null;
    plans: { plan: PaddleSetupPlan; state: "none" | "ok" | "mismatch"; message: string | null }[];
}

const errMessage = (err: unknown) => {
    if (err instanceof PaddleApiError) {
        if (err.status === 401) return "Paddle rejected the API key. Check QUICKDB_PADDLE_API_KEY.";
        if (err.status === 403) return `The API key lacks a permission this needs (${err.message}).`;
        return err.message;
    }
    return err instanceof Error ? err.message : String(err);
};

export const paddleCheckoutLink = () => `${getQdbConfig().siteUrl}${PADDLE_CHECKOUT_PATH}`;
export const paddleWebhookUrl = () => `${getQdbConfig().siteUrl}${PADDLE_WEBHOOK_PATH}`;

const missingEvents = (dest: PaddleNotificationSetting) => {
    const have = new Set((dest.subscribed_events ?? []).map(e => e.name));
    return PADDLE_EVENTS.filter(e => !have.has(e));
};

/** Runs every check against Paddle. Each one fails on its own, with Paddle's reason. */
export async function getPaddleSetupStatus(plans: PaddleSetupPlan[]): Promise<PaddleSetupStatus> {
    const cfg = getQdbConfig();
    const environment = cfg.paddleEnvironment;
    const token = cfg.paddleClientToken ?? "";
    const base: PaddleSetupStatus = {
        environment,
        apiKeySet: Boolean(cfg.paddleApiKey),
        clientTokenSet: Boolean(token),
        clientTokenMatches: token.startsWith(environment === "sandbox" ? "test_" : "live_"),
        webhookSecretInEnv: Boolean(cfg.paddleWebhookSecret),
        api: null,
        paymentLink: null,
        webhook: null,
        plans: plans.map(plan => ({ plan, state: plan.paddlePriceId ? "ok" : "none", message: null })),
    };
    if (!cfg.paddleApiKey) return base;

    const [api, paymentLink, webhook, planChecks] = await Promise.all([
        paddleRequest("/prices?per_page=1", "GET").then(
            (): Check<null> => ({ ok: true, value: null }),
            (err): Check<null> => ({ ok: false, message: errMessage(err) }),
        ),
        paddleRequest<{ data: { default_url: string | null } }>("/settings/checkout-url", "GET").then(
            (res): PaddleSetupStatus["paymentLink"] => ({
                ok: true,
                value: { expected: paddleCheckoutLink(), current: res.data.default_url },
            }),
            (err): PaddleSetupStatus["paymentLink"] => ({ ok: false, message: errMessage(err) }),
        ),
        findPaddleWebhookDestination().then(
            (dest): PaddleSetupStatus["webhook"] => ({
                ok: true,
                value: {
                    expected: paddleWebhookUrl(),
                    id: dest?.id ?? null,
                    active: Boolean(dest?.active),
                    missingEvents: dest ? missingEvents(dest) : [...PADDLE_EVENTS],
                    envSecretMatches:
                        dest && cfg.paddleWebhookSecret ? dest.endpoint_secret_key === cfg.paddleWebhookSecret : null,
                },
            }),
            (err): PaddleSetupStatus["webhook"] => ({ ok: false, message: errMessage(err) }),
        ),
        Promise.all(
            plans.map(async plan => {
                if (!plan.paddlePriceId) return { plan, state: "none" as const, message: null };
                const problem = await checkPaddlePrice(plan.paddlePriceId, plan);
                return { plan, state: problem ? ("mismatch" as const) : ("ok" as const), message: problem };
            }),
        ),
    ]);
    return { ...base, api, paymentLink, webhook, plans: planChecks };
}

type Result = { ok: true } | { ok: false; message: string };

/** Points Paddle's default payment link at /quickdb/checkout. */
export async function setPaddlePaymentLink(actor: { actorUserId: string; ipAddress?: string | null }): Promise<Result> {
    try {
        await paddleRequest("/settings/checkout-url", "PATCH", { default_url: paddleCheckoutLink() });
    } catch (err) {
        return { ok: false, message: errMessage(err) };
    }
    await recordAuditLog({
        actorUserId: actor.actorUserId,
        action: "PADDLE_PAYMENT_LINK_SET",
        resourceType: "paddle",
        details: { default_url: paddleCheckoutLink() },
        ipAddress: actor.ipAddress,
    });
    return { ok: true };
}

/** Creates the notification destination for this site, or turns it on and adds missing events. */
export async function ensurePaddleWebhook(actor: {
    actorUserId: string;
    ipAddress?: string | null;
}): Promise<Result & { created?: boolean }> {
    let created = false;
    try {
        const dest = await findPaddleWebhookDestination();
        if (!dest) {
            await paddleRequest("/notification-settings", "POST", {
                description: `QuickDB (${new URL(getQdbConfig().siteUrl).host})`,
                type: "url",
                destination: paddleWebhookUrl(),
                subscribed_events: [...PADDLE_EVENTS],
                api_version: 1,
                // Paddle's simulator can test the route too.
                traffic_source: "all",
            });
            created = true;
        } else {
            const have = (dest.subscribed_events ?? []).map(e => e.name).filter((n): n is string => Boolean(n));
            await paddleRequest(`/notification-settings/${encodeURIComponent(dest.id)}`, "PATCH", {
                active: true,
                subscribed_events: [...new Set([...have, ...PADDLE_EVENTS])],
            });
        }
    } catch (err) {
        return { ok: false, message: errMessage(err) };
    }
    await recordAuditLog({
        actorUserId: actor.actorUserId,
        action: created ? "PADDLE_WEBHOOK_CREATED" : "PADDLE_WEBHOOK_UPDATED",
        resourceType: "paddle",
        details: { destination: paddleWebhookUrl() },
        ipAddress: actor.ipAddress,
    });
    return { ok: true, created };
}

/**
 * Creates the plan's price in Paddle (and its product, unless the plan already
 * points at a price whose product can be reused) and links the plan to it.
 * The old price is left alone: subscribers on it keep paying it.
 */
export async function createPaddlePriceForPlan(input: {
    plan: PaddleSetupPlan & { code: string; description: string };
    actorUserId: string;
    ipAddress?: string | null;
}): Promise<Result> {
    const { plan } = input;
    if (plan.priceCents <= 0) return { ok: false, message: "Free plans don't need a Paddle price." };
    if (plan.billingInterval !== "month" && plan.billingInterval !== "year") {
        return { ok: false, message: "Paddle prices renew monthly or yearly; set the plan's billing to one of those." };
    }
    let priceId: string;
    try {
        let productId: string | null = null;
        if (plan.paddlePriceId) {
            const old = await paddleRequest<{ data: { product_id?: string } }>(
                `/prices/${encodeURIComponent(plan.paddlePriceId)}`,
                "GET",
            ).catch(() => null);
            productId = old?.data.product_id ?? null;
        }
        if (!productId) {
            const product = await paddleRequest<{ data: { id: string } }>("/products", "POST", {
                name: `QuickDB ${plan.name}`,
                tax_category: "standard",
                ...(plan.description.trim() ? { description: plan.description.trim().slice(0, 2048) } : {}),
                custom_data: { qdb_plan_code: plan.code },
            });
            productId = product.data.id;
        }
        const price = await paddleRequest<{ data: { id: string } }>("/prices", "POST", {
            product_id: productId,
            description: `QuickDB ${plan.name}, billed ${plan.billingInterval === "year" ? "yearly" : "monthly"}`,
            name: plan.name,
            unit_price: { amount: String(plan.priceCents), currency_code: plan.currency.toUpperCase() },
            billing_cycle: { interval: plan.billingInterval, frequency: 1 },
            quantity: { minimum: 1, maximum: 1 },
            custom_data: { qdb_plan_code: plan.code },
        });
        priceId = price.data.id;
    } catch (err) {
        return { ok: false, message: errMessage(err) };
    }
    if (!(await adminRepository.setPlanPaddlePriceId(plan.id, priceId))) {
        return { ok: false, message: `Paddle created ${priceId}, but the plan is gone. Paste the id into a plan.` };
    }
    await invalidatePlanCatalogCache();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "PADDLE_PRICE_CREATED",
        resourceType: "subscription_plans",
        resourceId: plan.id,
        details: { code: plan.code, paddle_price_id: priceId, replaced: plan.paddlePriceId },
        ipAddress: input.ipAddress,
    });
    return { ok: true };
}
