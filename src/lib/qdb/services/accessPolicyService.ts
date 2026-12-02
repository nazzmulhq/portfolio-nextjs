import { getQdbConfig } from "../config";
import { authRepository } from "../repositories";
import { getLeaseJwks, signClientAccessLease } from "../security";
import { getEffectiveEntitlements } from "./entitlementService";
import { ensureFallbackPlan } from "./onboardingService";
import type { ExtensionAuthContext } from "./types";

export const FREE_EXTENSION_FEATURES = [
    "connections",
    "table_viewer",
    "query_console",
    "query_builder",
    "saved_queries",
    "snippets",
    "import_export",
    "erd",
    "mcp",
    "ml_playground",
] as const;

export const PRO_PRODUCTIVITY_AND_INSIGHTS_FEATURES = [
    "data_compare",
    "schema_compare",
    "pivot",
    "aggregation_builder",
    "code_gen",
    "migration_generator",
    "seed_data",
    "schema_search",
    "data_profile",
    "index_analysis",
    "database_health",
    "query_profiler",
    "server_monitor",
    "query_history_dashboard",
    "dashboards",
    "schema_docs",
    "user_privileges",
] as const;

export const PRO_AI_FEATURES = [
    "ai_sql",
    "ai_chat",
    "ai_advisor",
    "ai_data_quality",
    "ai_schema_docs",
] as const;

export function getAccessPolicy() {
    const cfg = getQdbConfig();
    return {
        min_client_version: cfg.minClientVersion,
        lease_ttl: 120,
        heartbeat_interval: 60,
        lease_keys: getLeaseJwks(),
        providers: ["github", "google"],
        server_time: Math.floor(Date.now() / 1000),
    };
}

export async function issueClientLease(input: {
    ctx: ExtensionAuthContext;
    nonce: string;
    clientVersion?: string;
}): Promise<
    | {
          ok: true;
          lease: string;
          expires_in: number;
          expires_at: string;
          server_time: number;
          plan: string;
          status: string;
          features: string[];
      }
    | { ok: false; status: 403; code: string; message: string }
> {
    const cfg = getQdbConfig();
    let entitlements = await getEffectiveEntitlements(input.ctx.user.id, input.ctx.deviceId, input.clientVersion ?? null);
    const initialStatus = entitlements.subscription.status;
    if (initialStatus !== "active" && initialStatus !== "trialing") {
        if (await ensureFallbackPlan(input.ctx.user.id)) {
            entitlements = await getEffectiveEntitlements(input.ctx.user.id, input.ctx.deviceId, input.clientVersion ?? null);
        }
    }

    if (!entitlements.device.active) {
        return {
            ok: false,
            status: 403,
            code: "DEVICE_REVOKED",
            message: "Extension device has been revoked.",
        };
    }

    const plan = entitlements.subscription.plan;
    const status = entitlements.subscription.status;
    const subEligible = status === "active" || status === "trialing";
    if (!subEligible) {
        return {
            ok: false,
            status: 403,
            code: "SUBSCRIPTION_REQUIRED",
            message: `Active subscription or trial is required (current status: ${status}).`,
        };
    }

    const enabledSet = new Set<string>();

    for (const [key, entry] of Object.entries(entitlements.features)) {
        if (entry.enabled) {
            enabledSet.add(key);
        }
    }

    if (entitlements.features.basic_tools?.enabled !== false) {
        for (const key of FREE_EXTENSION_FEATURES) {
            enabledSet.add(key);
        }
    }

    const isPaidOrTrial = Boolean(entitlements.subscription.isPaid) || status === "trialing";
    if (isPaidOrTrial || entitlements.features.advanced_analysis?.enabled) {
        if (entitlements.features.advanced_analysis?.enabled !== false) {
            for (const key of PRO_PRODUCTIVITY_AND_INSIGHTS_FEATURES) {
                enabledSet.add(key);
            }
        }
    }

    if (isPaidOrTrial && entitlements.features.ai_generation?.enabled !== false) {
        for (const key of PRO_AI_FEATURES) {
            enabledSet.add(key);
        }
    }

    const limits: Record<string, number> = {
        devices: entitlements.device.device_limit,
        storage_mb: entitlements.storage.limit_mb,
    };
    if (typeof entitlements.features.ai_generation?.daily_limit === "number") {
        limits.ai_daily = entitlements.features.ai_generation.daily_limit;
    }

    const features = Array.from(enabledSet);
    const signed = signClientAccessLease({
        userId: input.ctx.user.id,
        sessionId: input.ctx.sessionId,
        deviceId: input.ctx.deviceId,
        plan,
        status,
        features,
        limits,
        minClientVersion: cfg.minClientVersion,
        nonce: input.nonce,
        ttlSeconds: 120,
    });

    await authRepository.touchDeviceLastSeen(input.ctx.deviceId, input.ctx.user.id);

    return {
        ok: true,
        lease: signed.lease,
        expires_in: signed.expiresIn,
        expires_at: signed.expiresAt,
        server_time: Math.floor(Date.now() / 1000),
        plan,
        status,
        features,
    };
}
