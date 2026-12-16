import { BUILTIN_FEATURE_KEYS, CUSTOM_FEATURE_PREFIX } from "../catalog";
import { getQdbConfig } from "../config";
import { evaluateGate, passedGateTimes } from "../featureGates";
import type { DeviceLocation } from "../geo";
import { authRepository } from "../repositories";
import { getLeaseJwks, signClientAccessLease } from "../security";
import { findActivePlan, getEffectiveEntitlements, listActivePlans } from "./entitlementService";
import { ensureFallbackPlan } from "./onboardingService";
import { getAccessRevision } from "./accessRevision";
import { getPublishedVersions } from "./extensionReleaseService";
import {
    extensionUpdateRequired,
    getPlatformPolicy,
    plansVisibleToMembers,
    requiredExtensionVersion,
    type PlatformPolicy,
} from "./platformPolicyService";
import type { EffectiveEntitlements, ExtensionAuthContext, PlanWithFeatures } from "./types";

/** The ids a set of enabled features grants: built-in tools and permissions in catalog order, then custom features. */
function grantedIds(enabled: (key: string) => boolean, keys: Iterable<string>): string[] {
    const custom = [...keys].filter(k => k.startsWith(CUSTOM_FEATURE_PREFIX) && enabled(k));
    return [...BUILTIN_FEATURE_KEYS.filter(enabled), ...custom.sort()];
}

/**
 * The ids the lease lists: tools a member may open, permissions inside them
 * (add/edit/delete rows, schema changes, export, charts…) and enabled custom
 * features. The member's plan decides (per-feature rows, gates and admin
 * overrides applied) in every plan mode. "Login only" hides plans and billing
 * but still puts every member on the default plan, so the tools and actions
 * the admin switches off there are off in the extension too.
 *
 * Login only never turns a signed-in member away: one without a plan of their
 * own (the default plan couldn't be assigned) gets `loginOnlyFallback`, the
 * default plan's ids, or every id when there is no active default plan.
 */
export function allowedToolIds(
    entitlements: EffectiveEntitlements,
    policy: PlatformPolicy,
    loginOnlyFallback?: readonly string[] | null,
): string[] {
    const status = entitlements.subscription.status;
    if (status !== "active" && status !== "trialing") {
        return policy.planMode === "login_only" ? [...(loginOnlyFallback ?? BUILTIN_FEATURE_KEYS)] : [];
    }
    return grantedIds(k => !!entitlements.features[k]?.enabled, Object.keys(entitlements.features));
}

/**
 * A plan's ids as a lease lists them, for members without a plan in Login only
 * mode: its switches, with each feature's dates and minimum version applied as
 * for members on the plan. `clientVersion` undefined skips the version check
 * (the desktop app, which numbers its versions apart from the extension).
 */
export function planToolIds(
    plan: Pick<PlanWithFeatures, "features">,
    clientVersion?: string | null,
    now: Date = new Date(),
): string[] {
    const on = new Set(
        plan.features.filter(f => f.enabled && evaluateGate(f, now, clientVersion) === null).map(f => f.featureKey),
    );
    return grantedIds(k => on.has(k), on);
}

const globalForGates = globalThis as unknown as { __qdbPassedGateTimes?: number };

/**
 * passedGateTimes over every active plan's features, for the published access
 * revision. When the database can't be read the last count stands, so the
 * revision doesn't move and send every client to renew for nothing.
 */
async function currentPassedGateTimes(databaseUp: boolean): Promise<number> {
    if (databaseUp) {
        try {
            const plans = await listActivePlans();
            globalForGates.__qdbPassedGateTimes = passedGateTimes(
                plans.flatMap(p => p.features),
                new Date(),
            );
        } catch {
            // Keep the last count.
        }
    }
    return globalForGates.__qdbPassedGateTimes ?? 0;
}

/**
 * The lowest extension version that gets a lease right now (null = any), from
 * the admin's choice in Access & sign-in. Without a policy (database down) the
 * `QUICKDB_MIN_CLIENT_VERSION` floor applies.
 */
export async function currentRequiredExtensionVersion(policy: PlatformPolicy | null): Promise<string | null> {
    const cfg = getQdbConfig();
    const published =
        !policy || policy.minExtension.mode === "latest" ? (await getPublishedVersions()).both : null;
    return requiredExtensionVersion(policy ?? { minExtension: { mode: "latest", version: "" } }, published, cfg.minClientVersion);
}

export async function getAccessPolicy() {
    // Lease keys must stay available while the database is down (cached
    // leases are still verified against them), so the policy read may fail.
    const [policy, revision] = await Promise.all([getPlatformPolicy().catch(() => null), getAccessRevision()]);
    const required = await currentRequiredExtensionVersion(policy);
    // A feature's window opening or closing changes leases with no admin
    // action to bump the revision: the count of passed start and end times
    // does, so open editors renew within seconds of it.
    const gateTimes = await currentPassedGateTimes(policy !== null);
    return {
        min_client_version: required ?? "",
        lease_ttl: 120,
        heartbeat_interval: 60,
        lease_keys: getLeaseJwks(),
        providers: ["github", "google"],
        server_time: Math.floor(Date.now() / 1000),
        // The extension's platform policy. Sign-in is always required here and
        // the lease decides every tool and action (the member's plan, in every
        // plan mode), so only the display choice varies: locked actions with a
        // lock, or hidden. `access_revision` moves with every change that
        // shapes a lease (accessRevision.ts): the extension renews when it
        // does. `plans_visible` is false in "Login only" mode, where members
        // can't pick a plan (the extension no longer reads it: its locks name
        // the lease's `plan_name` and link to Plan & billing).
        platform: {
            login_required: true,
            paid_plans_enabled: true,
            default_plan_code: policy?.defaultPlanCode ?? "free",
            locked_actions: policy?.lockedActions ?? "lock",
            plans_visible: policy ? plansVisibleToMembers(policy) : true,
            access_revision: gateTimes > 0 ? `${revision}~${gateTimes}` : revision,
            // Whether clients send feature usage (/usage/events). Off while the
            // policy can't be read, so nothing is sent that might be unwanted.
            usage_tracking: policy?.usageTracking ?? false,
        },
    };
}

export async function issueClientLease(input: {
    ctx: ExtensionAuthContext;
    nonce: string;
    clientVersion?: string;
    client?: "vscode" | "desktop";
    /** Where this renewal came from (lease route): saved on the device as its current place. */
    location?: DeviceLocation;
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
    | { ok: false; status: 403 | 426; code: string; message: string }
> {
    // An outdated extension gets nothing until it updates. The extension treats
    // 426 as final: it locks every tool and shows this message.
    const policy = await getPlatformPolicy();
    const required = await currentRequiredExtensionVersion(policy);
    if (extensionUpdateRequired({ clientVersion: input.clientVersion, client: input.client, required })) {
        return {
            ok: false,
            status: 426,
            code: "client_outdated",
            message: `Update QuickDB to ${required} or later to continue. Open the Extensions view and select Update.`,
        };
    }

    // A feature's minimum version is an extension version: the desktop app
    // numbers its own versions, so (as with the required version) it isn't
    // checked against it. Its dates still apply.
    const gateVersion = input.client === "desktop" ? undefined : (input.clientVersion ?? null);
    let entitlements = await getEffectiveEntitlements(input.ctx.user.id, input.ctx.deviceId, gateVersion);
    const initialStatus = entitlements.subscription.status;
    if (initialStatus !== "active" && initialStatus !== "trialing") {
        if (await ensureFallbackPlan(input.ctx.user.id)) {
            entitlements = await getEffectiveEntitlements(input.ctx.user.id, input.ctx.deviceId, gateVersion);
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
    if (!subEligible && policy.planMode !== "login_only") {
        return {
            ok: false,
            status: 403,
            code: "SUBSCRIPTION_REQUIRED",
            message: `Active subscription or trial is required (current status: ${status}).`,
        };
    }

    let loginOnlyFallback: string[] | null = null;
    // The plan whose tools the lease lists, by the name the admin gave it: the
    // extension's lock cards show it as their plan badge.
    let planName: string | null = subEligible ? entitlements.subscription.planName || null : null;
    if (!subEligible && policy.planMode === "login_only") {
        const defaultPlan = await findActivePlan(policy.defaultPlanCode);
        loginOnlyFallback = defaultPlan ? planToolIds(defaultPlan, gateVersion) : null;
        planName = defaultPlan?.name || null;
    }
    const features = allowedToolIds(entitlements, policy, loginOnlyFallback);
    const limits = { devices: entitlements.device.device_limit };
    const signed = signClientAccessLease({
        userId: input.ctx.user.id,
        sessionId: input.ctx.sessionId,
        deviceId: input.ctx.deviceId,
        plan,
        planName: planName ?? undefined,
        status,
        features,
        limits,
        minClientVersion: input.client === "desktop" ? undefined : (required ?? undefined),
        nonce: input.nonce,
        ttlSeconds: 120,
    });

    await authRepository.touchDeviceLastSeen(input.ctx.deviceId, input.ctx.user.id, input.location);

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
