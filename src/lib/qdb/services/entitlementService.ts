import { evaluateGate, hasGate, type FeatureGate } from "../featureGates";
import { atomicCheckAndIncrementQuota, kvDel, kvGet, kvSetEx } from "../redis";
import { entitlementRepository } from "../repositories";
import type { PlanRow } from "../repositories/entitlementRepository";
import { getPlatformPolicy, plansVisibleToMembers } from "./platformPolicyService";
import {
    parseJsonCol,
    toBool,
    toIso,
    type EffectiveEntitlements,
    type PlanSummary,
    type PlanWithFeatures,
} from "./types";

function todayDateStr(): string {
    return new Date().toISOString().slice(0, 10);
}

function toPlanSummary(r: PlanRow): PlanSummary {
    return {
        id: r.id,
        code: r.code,
        name: r.name,
        priceCents: Number(r.price_cents),
        currency: r.currency,
        billingInterval: r.billing_interval,
        stripePriceId: r.stripe_price_id,
        deviceLimit: Number(r.device_limit),
        storageLimitMb: Number(r.storage_limit_mb),
        description: r.description || "",
        isActive: toBool(r.is_active),
        isPublic: toBool(r.is_public),
        sortOrder: Number(r.sort_order ?? 0),
        badgeLabel: r.badge_label || null,
    };
}

// Plan catalog changes only through the admin console, which calls
// invalidatePlanCatalogCache(); the TTL bounds staleness on other instances.
const PLAN_CACHE_TTL_MS = 30_000;
const globalForPlans = globalThis as unknown as {
    __qdbPlanCache?: { value: PlanWithFeatures[]; expiresAt: number };
};

export function invalidatePlanCatalogCache(): void {
    globalForPlans.__qdbPlanCache = undefined;
}

async function loadActivePlanCatalog(): Promise<PlanWithFeatures[]> {
    const cached = globalForPlans.__qdbPlanCache;
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    const rows = await entitlementRepository.listPlans();
    const featureRows = await entitlementRepository.listFeaturesForPlans(rows.map(r => r.id));
    const value = rows.map(r => ({
        ...toPlanSummary(r),
        features: featureRows
            .filter(f => f.plan_id === r.id)
            .map(f => ({
                featureKey: f.feature_key,
                enabled: toBool(f.is_enabled),
                limitValue: f.limit_value === null ? null : Number(f.limit_value),
                availableFrom: toIso(f.available_from),
                availableUntil: toIso(f.available_until),
                minVersion: f.min_extension_version || null,
            })),
    }));
    globalForPlans.__qdbPlanCache = { value, expiresAt: Date.now() + PLAN_CACHE_TTL_MS };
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

export interface EffectivePlanLimits {
    subscriptionId: string | null;
    planCode: string;
    planName: string;
    priceCents: number;
    currency: string;
    billingInterval: string;
    isPaid: boolean;
    status: string;
    deviceLimit: number;
    storageLimitMb: number;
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
            storageLimitMb: 100,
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
        storageLimitMb: Number(row.storage_limit_mb),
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
    const cachedRaw = !deviceId ? await kvGet(cacheKey) : null;
    if (cachedRaw) {
        try {
            return JSON.parse(cachedRaw) as EffectiveEntitlements;
        } catch {
            // Recompute on corrupt cache
        }
    }

    const plan = await getUserEffectivePlanLimits(userId);
    const subEligible = plan.status === "active" || plan.status === "trialing";
    const today = todayDateStr();

    const [entRows, parentalRow, usageRows, usedBytes, deviceRows] = await Promise.all([
        entitlementRepository.listUserEntitlements(userId),
        entitlementRepository.getParentalPolicy(userId),
        entitlementRepository.listUsageForDate(userId, today),
        entitlementRepository.getUserStorageBytes(userId),
        entitlementRepository.listActiveDeviceIds(userId),
    ]);

    const restrictedSet = new Set<string>();
    if (parentalRow && toBool(parentalRow.is_enabled)) {
        const list = parseJsonCol<string[]>(parentalRow.restricted_features_json, []);
        for (const item of list) {
            restrictedSet.add(item);
        }
    }

    const usageMap = new Map<string, number>();
    for (const u of usageRows) {
        usageMap.set(u.feature_key, Number(u.request_count));
    }

    const features: EffectiveEntitlements["features"] = {};
    for (const ent of entRows) {
        const notExpired = !ent.expires_at || new Date(ent.expires_at).getTime() > Date.now();
        const enabled =
            subEligible &&
            notExpired &&
            toBool(ent.is_enabled) &&
            !restrictedSet.has(ent.feature_key);

        features[ent.feature_key] = {
            enabled,
            ...(ent.limit_value !== null ? { daily_limit: Number(ent.limit_value) } : {}),
            ...(usageMap.has(ent.feature_key) || ent.limit_value !== null
                ? { used_today: usageMap.get(ent.feature_key) ?? 0 }
                : {}),
            source: ent.source,
        };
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
        storage: {
            used_mb: Math.round((usedBytes / (1024 * 1024)) * 100) / 100,
            limit_mb: plan.storageLimitMb,
        },
    };

    if (!deviceId) {
        await kvSetEx(cacheKey, JSON.stringify(result), 60);
    }
    return result;
}

export async function invalidateEntitlementCache(userId: string): Promise<void> {
    await kvDel(`entitlements:${userId}`);
}

export type FeatureCheckOutcome =
    | { ok: true; entitlements: EffectiveEntitlements }
    | { ok: false; status: 403 | 429; code: string; message: string };

/**
 * 6-stage server-side feature & atomic quota enforcement.
 * Never trusts client UI state or cached offline flags.
 */
export async function requireFeatureAndConsumeQuota(
    userId: string,
    featureKey: string,
    tokensUsed = 0,
    clientVersion?: string | null,
): Promise<FeatureCheckOutcome> {
    const entitlements = await getEffectiveEntitlements(userId, undefined, clientVersion);
    const subStatus = entitlements.subscription.status;

    if (subStatus !== "active" && subStatus !== "trialing") {
        return {
            ok: false,
            status: 403,
            code: "SUBSCRIPTION_REQUIRED",
            message: `Active subscription required (current status: ${subStatus}).`,
        };
    }

    const feat = entitlements.features[featureKey];
    if (feat?.gated) {
        const why = {
            not_started: "is not available yet",
            ended: "is no longer available",
            version: `needs QuickDB ${feat.min_version ?? "a newer version"} or later`,
        }[feat.gated];
        return {
            ok: false,
            status: 403,
            code: "FEATURE_NOT_AVAILABLE",
            message: `Feature "${featureKey}" ${why}.`,
        };
    }
    if (!feat || !feat.enabled) {
        return {
            ok: false,
            status: 403,
            code: "FEATURE_NOT_AVAILABLE",
            message: `Feature "${featureKey}" is disabled or not included in your plan.`,
        };
    }

    const today = todayDateStr();
    if (typeof feat.daily_limit === "number") {
        const quotaKey = `quota:${userId}:${featureKey}:${today}`;
        const quotaRes = await atomicCheckAndIncrementQuota(quotaKey, feat.daily_limit, 90_000);
        if (!quotaRes.allowed) {
            return {
                ok: false,
                status: 429,
                code: "QUOTA_EXCEEDED",
                message: `Daily quota (${feat.daily_limit}) reached for "${featureKey}".`,
            };
        }
    }

    await entitlementRepository.incrementUsageMetric(userId, featureKey, today, tokensUsed);
    await invalidateEntitlementCache(userId);
    return { ok: true, entitlements };
}

export async function getUserUsageSummary(userId: string) {
    const rows = await entitlementRepository.listUsageHistory(userId, 60);

    const today = todayDateStr();
    let requestsToday = 0;
    let tokensToday = 0;
    let requestsTotal = 0;
    let tokensTotal = 0;

    const history = rows.map(r => {
        const dStr =
            r.period_date instanceof Date
                ? r.period_date.toISOString().slice(0, 10)
                : String(r.period_date).slice(0, 10);
        const reqs = Number(r.request_count);
        const toks = Number(r.tokens_used);
        requestsTotal += reqs;
        tokensTotal += toks;
        if (dStr === today) {
            requestsToday += reqs;
            tokensToday += toks;
        }
        return {
            featureKey: r.feature_key,
            periodDate: dStr,
            requestCount: reqs,
            tokensUsed: toks,
        };
    });

    return {
        requestsToday,
        tokensToday,
        requestsTotal,
        tokensTotal,
        history,
    };
}
