import { evaluateGate, hasGate, type FeatureGate } from "../featureGates";
import { kvDel, kvGet, kvSetEx } from "../redis";
import { entitlementRepository } from "../repositories";
import type { PlanRow } from "../repositories/entitlementRepository";
import { bumpAccessRevision, getAccessRevision } from "./accessRevision";
import { getPlatformPolicy, plansVisibleToMembers } from "./platformPolicyService";
import {
    parseJsonCol,
    toBool,
    toIso,
    type EffectiveEntitlements,
    type PlanSummary,
    type PlanWithFeatures,
} from "./types";

function toPlanSummary(r: PlanRow): PlanSummary {
    return {
        id: r.id,
        code: r.code,
        name: r.name,
        priceCents: Number(r.price_cents),
        currency: r.currency,
        billingInterval: r.billing_interval,
        stripePriceId: r.stripe_price_id,
        paddlePriceId: r.paddle_price_id ?? null,
        deviceLimit: Number(r.device_limit),
        description: r.description || "",
        isActive: toBool(r.is_active),
        isPublic: toBool(r.is_public),
        sortOrder: Number(r.sort_order ?? 0),
        badgeLabel: r.badge_label || null,
    };
}

// Plan catalog changes only through the admin console, which calls
// invalidatePlanCatalogCache(). That and invalidateEntitlementCache() bump the
// access revision (accessRevision.ts): open extensions renew their lease
// within seconds, and other instances drop a copy built under an older
// revision instead of waiting for the TTL.
const PLAN_CACHE_TTL_MS = 30_000;
const globalForPlans = globalThis as unknown as {
    __qdbPlanCache?: { value: PlanWithFeatures[]; expiresAt: number; revision: string };
};

export function invalidatePlanCatalogCache(): Promise<void> {
    globalForPlans.__qdbPlanCache = undefined;
    return bumpAccessRevision();
}

async function loadActivePlanCatalog(): Promise<PlanWithFeatures[]> {
    const revision = await getAccessRevision();
    const cached = globalForPlans.__qdbPlanCache;
    if (cached && cached.expiresAt > Date.now() && cached.revision === revision) return cached.value;

    const rows = await entitlementRepository.listPlans();
    const featureRows = await entitlementRepository.listFeaturesForPlans(rows.map(r => r.id));
    const value = rows.map(r => ({
        ...toPlanSummary(r),
        features: featureRows
            .filter(f => f.plan_id === r.id)
            .map(f => ({
                featureKey: f.feature_key,
                enabled: toBool(f.is_enabled),
                availableFrom: toIso(f.available_from),
                availableUntil: toIso(f.available_until),
                minVersion: f.min_extension_version || null,
            })),
    }));
    globalForPlans.__qdbPlanCache = { value, expiresAt: Date.now() + PLAN_CACHE_TTL_MS, revision };
    return value;
}

/** All active plans, including ones hidden from members (admin use). */
export async function listActivePlans(): Promise<PlanWithFeatures[]> {
    return loadActivePlanCatalog();
}

/** Active plans members are allowed to see and choose. */
export async function listPublicPlans(): Promise<PlanWithFeatures[]> {
    const plans = await loadActivePlanCatalog();
    return plans.filter(p => p.isPublic);
}

export async function findActivePlan(code: string): Promise<PlanWithFeatures | null> {
    const plans = await loadActivePlanCatalog();
    return plans.find(p => p.code === code) ?? null;
}

interface EffectivePlanLimits {
    subscriptionId: string | null;
    planCode: string;
    planName: string;
    priceCents: number;
    currency: string;
    billingInterval: string;
    isPaid: boolean;
    status: string;
    deviceLimit: number;
    expiresAt: string | null;
    trialEndsAt: string | null;
    cancelAtPeriodEnd: boolean;
}

export async function getUserEffectivePlanLimits(userId: string): Promise<EffectivePlanLimits> {
    const row = await entitlementRepository.findLatestUserSubscription(userId);

    if (!row) {
        return {
            // "free" keeps the extension's long-standing contract; status "none" marks the gap.
            subscriptionId: null,
            planCode: "free",
            planName: "No plan",
            priceCents: 0,
            currency: "usd",
            billingInterval: "month",
            isPaid: false,
            status: "none",
            deviceLimit: 1,
            expiresAt: null,
            trialEndsAt: null,
            cancelAtPeriodEnd: false,
        };
    }

    let status = row.status;
    if (
        (status === "active" || status === "trialing") &&
        row.current_period_end &&
        new Date(row.current_period_end).getTime() <= Date.now()
    ) {
        status = "expired";
    }

    return {
        subscriptionId: row.sub_id,
        planCode: row.plan_code,
        planName: row.plan_name,
        priceCents: Number(row.price_cents),
        currency: row.currency,
        billingInterval: row.billing_interval,
        isPaid: Number(row.price_cents) > 0,
        status,
        deviceLimit: Number(row.device_limit),
        expiresAt: toIso(row.current_period_end),
        trialEndsAt: toIso(row.trial_end),
        cancelAtPeriodEnd: toBool(row.cancel_at_period_end),
    };
}

export async function isTrialEligible(userId: string): Promise<boolean> {
    const policy = await getPlatformPolicy();
    if (!policy.trial.enabled || !plansVisibleToMembers(policy)) return false;
    const [plan, usedTrialOrPaid, trialPlan] = await Promise.all([
        getUserEffectivePlanLimits(userId),
        entitlementRepository.hasUsedTrialOrPaid(userId),
        findActivePlan(policy.trial.planCode),
    ]);
    if (usedTrialOrPaid || !trialPlan) return false;
    return !plan.isPaid || plan.status === "none";
}

/**
 * What this member can use right now. `clientVersion` is the extension's version
 * for extension API calls (null = it did not say); leave it undefined for the
 * member portal, which shows the plan and ignores version gates.
 */
export async function getEffectiveEntitlements(
    userId: string,
    deviceId?: string,
    clientVersion?: string | null,
): Promise<EffectiveEntitlements> {
    const base = await computeEntitlements(userId, deviceId);
    return applyFeatureGates(base, clientVersion);
}

/**
 * Plan features can open and close on dates and need a minimum extension
 * version. Evaluated on every read (never cached) so a window opens and closes
 * on time. Per-user admin overrides are exempt.
 */
async function applyFeatureGates(
    base: EffectiveEntitlements,
    clientVersion: string | null | undefined,
): Promise<EffectiveEntitlements> {
    const plan = await findActivePlan(base.subscription.plan);
    if (!plan) return base;
    const gates = new Map<string, FeatureGate>();
    for (const f of plan.features) {
        const gate = { availableFrom: f.availableFrom, availableUntil: f.availableUntil, minVersion: f.minVersion };
        if (hasGate(gate)) gates.set(f.featureKey, gate);
    }
    if (gates.size === 0) return base;

    const now = new Date();
    const features: EffectiveEntitlements["features"] = {};
    for (const [key, feat] of Object.entries(base.features)) {
        const gate = gates.get(key);
        if (!gate || feat.source === "admin_override") {
            features[key] = feat;
            continue;
        }
        const reason = evaluateGate(gate, now, clientVersion);
        features[key] = {
            ...feat,
            enabled: feat.enabled && reason === null,
            ...(reason ? { gated: reason } : {}),
            available_from: gate.availableFrom,
            available_until: gate.availableUntil,
            min_version: gate.minVersion,
        };
    }
    return { ...base, features };
}

async function computeEntitlements(
    userId: string,
    deviceId?: string,
): Promise<EffectiveEntitlements> {
    const cacheKey = `entitlements:${userId}`;
    // Cached with the revision it was computed under: a copy another
    // instance computed just before an admin change is never served after it.
    const revision = await getAccessRevision();
    const cachedRaw = !deviceId ? await kvGet(cacheKey) : null;
    if (cachedRaw) {
        try {
            const cached = JSON.parse(cachedRaw) as { revision?: string; value?: EffectiveEntitlements };
            if (cached.revision === revision && cached.value) return cached.value;
        } catch {
            // Recompute on corrupt cache
        }
    }

    const plan = await getUserEffectivePlanLimits(userId);
    const subEligible = plan.status === "active" || plan.status === "trialing";

    const [entRows, deviceRows] = await Promise.all([
        entitlementRepository.listUserEntitlements(userId),
        entitlementRepository.listActiveDeviceIds(userId),
    ]);

    const features: EffectiveEntitlements["features"] = {};
    for (const ent of entRows) {
        const notExpired = !ent.expires_at || new Date(ent.expires_at).getTime() > Date.now();
        const enabled =
            subEligible &&
            notExpired &&
            toBool(ent.is_enabled);

        features[ent.feature_key] = { enabled, source: ent.source };
    }

    const activeDeviceMatch = deviceId
        ? deviceRows.some(d => d.id === deviceId && toBool(d.is_active))
        : true;

    const result: EffectiveEntitlements = {
        subscription: {
            id: plan.subscriptionId,
            plan: plan.planCode,
            planName: plan.planName,
            isPaid: plan.isPaid,
            status: plan.status,
            expiresAt: plan.expiresAt,
            cancelAtPeriodEnd: plan.cancelAtPeriodEnd,
        },
        features,
        device: {
            active: activeDeviceMatch,
            device_limit: plan.deviceLimit,
            active_devices_count: deviceRows.length,
        },
    };

    if (!deviceId) {
        await kvSetEx(cacheKey, JSON.stringify({ revision, value: result }), 60);
    }
    return result;
}

/**
 * Drops a member's cached entitlements and bumps the access revision, so their
 * open editors renew within seconds. `notifyClients: false` skips the bump
 * where the member is getting a fresh lease anyway, or where the caller bumps
 * once for many members (invalidatePlanCatalogCache).
 */
export async function invalidateEntitlementCache(
    userId: string,
    opts: { notifyClients?: boolean } = {},
): Promise<void> {
    await kvDel(`entitlements:${userId}`);
    if (opts.notifyClients !== false) await bumpAccessRevision();
}
