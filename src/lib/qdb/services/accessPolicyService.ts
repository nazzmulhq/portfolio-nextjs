import { BUILTIN_FEATURE_KEYS, CUSTOM_FEATURE_PREFIX } from "../catalog";
import { getQdbConfig } from "../config";
import { authRepository } from "../repositories";
import { getLeaseJwks, signClientAccessLease } from "../security";
import { getEffectiveEntitlements } from "./entitlementService";
import { ensureFallbackPlan } from "./onboardingService";
import { getPlatformPolicy, type PlatformPolicy } from "./platformPolicyService";
import type { EffectiveEntitlements, ExtensionAuthContext } from "./types";

/**
 * The ids the lease lists: tools a member may open, permissions inside them
 * (add/edit/delete rows, schema changes, export, charts…) and enabled custom
 * features. "Login only" mode is the sign-in-only release: every tool and
 * permission for every signed-in member. Otherwise the member's plan decides
 * (per-feature rows, gates and admin overrides applied).
 */
export function allowedToolIds(entitlements: EffectiveEntitlements, policy: PlatformPolicy): string[] {
    if (policy.planMode === "login_only") return [...BUILTIN_FEATURE_KEYS];
    const status = entitlements.subscription.status;
    if (status !== "active" && status !== "trialing") return [];
    const custom = Object.keys(entitlements.features).filter(
        k => k.startsWith(CUSTOM_FEATURE_PREFIX) && entitlements.features[k]?.enabled,
    );
    return [...BUILTIN_FEATURE_KEYS.filter(k => entitlements.features[k]?.enabled), ...custom.sort()];
}

export async function getAccessPolicy() {
    const cfg = getQdbConfig();
    // Lease keys must stay available while the database is down (cached
    // leases are still verified against them), so the policy read may fail.
    const policy = await getPlatformPolicy().catch(() => null);
    return {
        min_client_version: cfg.minClientVersion,
        lease_ttl: 120,
        heartbeat_interval: 60,
        lease_keys: getLeaseJwks(),
        providers: ["github", "google"],
        server_time: Math.floor(Date.now() / 1000),
        // The extension's platform policy. Sign-in is always required here and
        // the lease decides every tool ("Login only" mode lists them all), so
        // only the display choice varies: locked actions with a lock, or hidden.
        platform: {
            login_required: true,
            paid_plans_enabled: true,
            default_plan_code: policy?.defaultPlanCode ?? "free",
            locked_actions: policy?.lockedActions ?? "lock",
        },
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
    const policy = await getPlatformPolicy();
    const subEligible = status === "active" || status === "trialing";
    if (!subEligible && policy.planMode !== "login_only") {
        return {
            ok: false,
            status: 403,
            code: "SUBSCRIPTION_REQUIRED",
            message: `Active subscription or trial is required (current status: ${status}).`,
        };
    }

    const features = allowedToolIds(entitlements, policy);
    const limits = { devices: entitlements.device.device_limit };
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
