import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows } from "../db";
import { atomicCheckAndIncrementQuota, kvDel, kvGet, kvSetEx } from "../redis";
import {
    parseJsonCol,
    toBool,
    toIso,
    type EffectiveEntitlements,
    type PlanSummary,
} from "./types";

function todayDateStr(): string {
    return new Date().toISOString().slice(0, 10);
}

export async function listActivePlans(): Promise<PlanSummary[]> {
    const rows = await queryRows<{
        id: string;
        code: "free" | "pro" | "enterprise";
        name: string;
        price_cents: number;
        currency: string;
        billing_interval: string;
        stripe_price_id: string | null;
        device_limit: number;
        storage_limit_mb: number;
        description: string | null;
    }>(
        `SELECT id, code, name, price_cents, currency, billing_interval, stripe_price_id, device_limit, storage_limit_mb, description
         FROM subscription_plans
         WHERE is_active = TRUE
         ORDER BY price_cents ASC`,
    );
    return rows.map(r => ({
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
    }));
}

export async function getUserEffectivePlanLimits(userId: string): Promise<{
    subscriptionId: string | null;
    planCode: "free" | "pro" | "enterprise";
    planName: string;
    status: string;
    deviceLimit: number;
    storageLimitMb: number;
    expiresAt: string | null;
    cancelAtPeriodEnd: boolean;
}> {
    const row = await queryOne<{
        sub_id: string;
        status: string;
        current_period_end: Date | string | null;
        cancel_at_period_end: number | boolean;
        plan_code: "free" | "pro" | "enterprise";
        plan_name: string;
        device_limit: number;
        storage_limit_mb: number;
    }>(
        `SELECT s.id AS sub_id, s.status, s.current_period_end, s.cancel_at_period_end,
                p.code AS plan_code, p.name AS plan_name, p.device_limit, p.storage_limit_mb
         FROM subscriptions s
         INNER JOIN subscription_plans p ON p.id = s.plan_id
         WHERE s.user_id = ?
         ORDER BY
           FIELD(s.status, 'active', 'trialing', 'past_due', 'unpaid', 'canceled'),
           s.updated_at DESC
         LIMIT 1`,
        [userId],
    );

    if (!row) {
        return {
            subscriptionId: null,
            planCode: "free",
            planName: "Free",
            status: "none",
            deviceLimit: 1,
            storageLimitMb: 100,
            expiresAt: null,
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
        status,
        deviceLimit: Number(row.device_limit),
        storageLimitMb: Number(row.storage_limit_mb),
        expiresAt: toIso(row.current_period_end),
        cancelAtPeriodEnd: toBool(row.cancel_at_period_end),
    };
}

export async function getEffectiveEntitlements(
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

    const [entRows, parentalRow, usageRows, storageRow, deviceRows] = await Promise.all([
        queryRows<{
            feature_key: string;
            is_enabled: number | boolean;
            limit_value: number | null;
            source: string;
            expires_at: Date | string | null;
        }>(
            `SELECT feature_key, is_enabled, limit_value, source, expires_at
             FROM user_entitlements
             WHERE user_id = ?`,
            [userId],
        ),
        queryOne<{
            is_enabled: number | boolean;
            restricted_features_json: string | string[];
        }>(
            `SELECT is_enabled, restricted_features_json
             FROM parental_control_policies
             WHERE user_id = ?`,
            [userId],
        ),
        queryRows<{ feature_key: string; request_count: number }>(
            `SELECT feature_key, request_count
             FROM usage_metrics
             WHERE user_id = ? AND period_date = ?`,
            [userId, todayDateStr()],
        ),
        queryOne<{ total_bytes: number | null }>(
            `SELECT COALESCE(SUM(size_bytes), 0) AS total_bytes
             FROM user_storage_files
             WHERE user_id = ? AND deleted_at IS NULL`,
            [userId],
        ),
        queryRows<{ id: string; is_active: number | boolean }>(
            `SELECT id, is_active FROM extension_devices WHERE user_id = ? AND is_active = TRUE`,
            [userId],
        ),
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

    const usedBytes = Number(storageRow?.total_bytes ?? 0);
    const result: EffectiveEntitlements = {
        subscription: {
            id: plan.subscriptionId,
            plan: plan.planCode,
            planName: plan.planName,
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
): Promise<FeatureCheckOutcome> {
    const entitlements = await getEffectiveEntitlements(userId);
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

    await executeSql(
        `INSERT INTO usage_metrics
         (id, user_id, feature_key, period_date, request_count, tokens_used, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, UTC_TIMESTAMP(6))
         ON DUPLICATE KEY UPDATE
           request_count = request_count + 1,
           tokens_used = tokens_used + VALUES(tokens_used),
           updated_at = UTC_TIMESTAMP(6)`,
        [randomUuid(), userId, featureKey, today, tokensUsed],
    );

    await invalidateEntitlementCache(userId);
    return { ok: true, entitlements };
}

export async function getUserUsageSummary(userId: string) {
    const rows = await queryRows<{
        feature_key: string;
        period_date: Date | string;
        request_count: number;
        tokens_used: number;
    }>(
        `SELECT feature_key, period_date, request_count, tokens_used
         FROM usage_metrics
         WHERE user_id = ?
         ORDER BY period_date DESC, feature_key ASC
         LIMIT 60`,
        [userId],
    );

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
