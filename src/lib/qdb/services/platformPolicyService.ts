import { z } from "zod";
import { getQdbConfig } from "../config";
import { compareVersions, VERSION_RE } from "../featureGates";
import { systemSettingsRepository, userRepository } from "../repositories";
import { bumpAccessRevision, getAccessRevision } from "./accessRevision";
import { hasAdminAccess, parseJsonCol, type SafeUserDto } from "./types";

export const PLAN_MODES = ["login_only", "default_plan", "plan_required"] as const;
export type PlanMode = (typeof PLAN_MODES)[number];

export const PLAN_MODE_META: Record<PlanMode, { label: string; summary: string }> = {
    login_only: {
        label: "Login only",
        summary:
            "Members just sign in. Plans and billing stay hidden and everyone is placed on the default plan automatically: the tools and actions switched off on it are off for them.",
    },
    default_plan: {
        label: "Login + default plan, upgrades optional",
        summary:
            "Members start on the default plan right after sign-in and can browse plans and buy upgrades from Billing.",
    },
    plan_required: {
        label: "Login + choose a plan",
        summary:
            "Members must pick a plan (free or paid) as the last onboarding step before they can use QuickDB.",
    },
};

export const LOCKED_ACTION_MODES = ["lock", "hide"] as const;
export type LockedActionMode = (typeof LOCKED_ACTION_MODES)[number];

/**
 * Which extension versions get a lease: "latest" = the newest version on both
 * the Marketplace and Open VSX (extensionReleaseService.ts), "version" = the
 * admin's `version` or newer, "any" = no minimum.
 */
export const MIN_EXTENSION_MODES = ["latest", "version", "any"] as const;
export type MinExtensionMode = (typeof MIN_EXTENSION_MODES)[number];

export interface PlatformPolicy {
    planMode: PlanMode;
    defaultPlanCode: string;
    allowSignups: boolean;
    allowedEmailDomains: string[];
    loginMethods: { email: boolean; google: boolean; github: boolean };
    requireProfileStep: boolean;
    requireAdminMfa: boolean;
    maintenanceMode: boolean;
    maintenanceMessage: string;
    announcement: string;
    trial: { enabled: boolean; days: number; planCode: string };
    /**
     * How the extension shows tools and actions a member's plan doesn't
     * include: "lock" = disabled with a lock and the reason, "hide" = left out.
     */
    lockedActions: LockedActionMode;
    /** Older extension versions are refused a lease (426) until they update. */
    minExtension: { mode: MinExtensionMode; version: string };
    /**
     * Whether the extension and desktop app send which tools members open, for
     * how long, and which actions they run (ids and times only; see usageService).
     */
    usageTracking: boolean;
    updatedAt: string | null;
}

const POLICY_KEY = "platform_policy";
const CACHE_TTL_MS = 15_000;

const DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function defaultPolicy(): PlatformPolicy {
    const cfg = getQdbConfig();
    return {
        planMode: "plan_required",
        defaultPlanCode: "free",
        allowSignups: true,
        allowedEmailDomains: [],
        loginMethods: { email: true, google: true, github: true },
        requireProfileStep: true,
        requireAdminMfa: false,
        maintenanceMode: false,
        maintenanceMessage: "",
        announcement: "",
        trial: {
            enabled: true,
            days: Math.max(1, Math.min(365, cfg.trialDays || 14)),
            planCode: "pro",
        },
        lockedActions: "lock",
        minExtension: { mode: "latest", version: "" },
        usageTracking: true,
        updatedAt: null,
    };
}

// Each field falls back individually so one malformed key never resets the rest.
function buildStoredPolicySchema(d: PlatformPolicy) {
    return z.object({
        planMode: z.enum(PLAN_MODES).catch(d.planMode),
        defaultPlanCode: z.string().min(1).max(64).catch(d.defaultPlanCode),
        allowSignups: z.boolean().catch(d.allowSignups),
        allowedEmailDomains: z.array(z.string().regex(DOMAIN_RE)).max(50).catch(d.allowedEmailDomains),
        loginMethods: z
            .object({
                email: z.boolean().catch(true),
                google: z.boolean().catch(true),
                github: z.boolean().catch(true),
            })
            .catch(d.loginMethods),
        requireProfileStep: z.boolean().catch(d.requireProfileStep),
        requireAdminMfa: z.boolean().catch(d.requireAdminMfa),
        maintenanceMode: z.boolean().catch(d.maintenanceMode),
        maintenanceMessage: z.string().max(500).catch(d.maintenanceMessage),
        announcement: z.string().max(300).catch(d.announcement),
        trial: z
            .object({
                enabled: z.boolean().catch(d.trial.enabled),
                days: z.number().int().min(1).max(365).catch(d.trial.days),
                planCode: z.string().min(1).max(64).catch(d.trial.planCode),
            })
            .catch(d.trial),
        lockedActions: z.enum(LOCKED_ACTION_MODES).catch(d.lockedActions),
        minExtension: z
            .object({
                mode: z.enum(MIN_EXTENSION_MODES).catch(d.minExtension.mode),
                version: z.union([z.literal(""), z.string().regex(VERSION_RE)]).catch(""),
            })
            .catch(d.minExtension),
        usageTracking: z.boolean().catch(d.usageTracking),
    });
}

const globalForPolicy = globalThis as unknown as {
    __qdbPolicyCache?: { value: PlatformPolicy; expiresAt: number; revision: string };
};

function invalidatePlatformPolicyCache(): void {
    globalForPolicy.__qdbPolicyCache = undefined;
}

export async function getPlatformPolicy(): Promise<PlatformPolicy> {
    // A save on another instance moves the access revision: drop the copy then.
    const revision = await getAccessRevision();
    const cached = globalForPolicy.__qdbPolicyCache;
    if (cached && cached.expiresAt > Date.now() && cached.revision === revision) {
        return cached.value;
    }

    const defaults = defaultPolicy();
    const row = await systemSettingsRepository.getSetting(POLICY_KEY);

    let value = defaults;
    if (row) {
        const stored = parseJsonCol<Record<string, unknown>>(row.value_json, {});
        const parsed = buildStoredPolicySchema(defaults).parse({ ...defaults, ...stored });
        value = {
            ...parsed,
            updatedAt:
                row.updated_at instanceof Date
                    ? row.updated_at.toISOString()
                    : new Date(row.updated_at).toISOString(),
        };
    }

    globalForPolicy.__qdbPolicyCache = { value, expiresAt: Date.now() + CACHE_TTL_MS, revision };
    return value;
}

export async function savePlatformPolicy(input: {
    next: Omit<PlatformPolicy, "updatedAt">;
    actorUserId: string;
    ipAddress?: string | null;
}): Promise<void> {
    const previous = await getPlatformPolicy();
    const json = JSON.stringify(input.next);

    await systemSettingsRepository.upsertSetting(POLICY_KEY, json, input.actorUserId);
    invalidatePlatformPolicyCache();
    // The plan mode, default plan and display choice all shape leases.
    await bumpAccessRevision();

    const changedKeys = (Object.keys(input.next) as (keyof typeof input.next)[]).filter(
        key => JSON.stringify(previous[key]) !== JSON.stringify(input.next[key]),
    );
    await userRepository.insertAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLATFORM_POLICY_UPDATED",
        resourceType: "system_settings",
        resourceId: POLICY_KEY,
        details: { changed: changedKeys },
        ipAddress: input.ipAddress,
    });
}

export function editablePolicy(policy: PlatformPolicy): Omit<PlatformPolicy, "updatedAt"> {
    const copy: Partial<PlatformPolicy> = { ...policy };
    delete copy.updatedAt;
    return copy as Omit<PlatformPolicy, "updatedAt">;
}

export function plansVisibleToMembers(policy: PlatformPolicy): boolean {
    return policy.planMode !== "login_only";
}

export function isPlanStepRequired(policy: PlatformPolicy, user: SafeUserDto): boolean {
    return policy.planMode === "plan_required" && !hasAdminAccess(user);
}

export function isAdminMfaRequired(policy: PlatformPolicy, user: SafeUserDto): boolean {
    return getQdbConfig().requireAdminMfa || policy.requireAdminMfa || user.mfaEnabled;
}

export function isAdminMfaForcedByEnv(): boolean {
    return getQdbConfig().requireAdminMfa;
}

function isEmailDomainAllowed(policy: PlatformPolicy, email: string): boolean {
    if (policy.allowedEmailDomains.length === 0) return true;
    const domain = email.trim().toLowerCase().split("@")[1] || "";
    return policy.allowedEmailDomains.some(d => domain === d || domain.endsWith(`.${d}`));
}

export type SignupBlockReason = "signups_closed" | "domain_not_allowed";

export function getSignupBlockReason(
    policy: PlatformPolicy,
    email: string,
): SignupBlockReason | null {
    if (!policy.allowSignups) return "signups_closed";
    if (!isEmailDomainAllowed(policy, email)) return "domain_not_allowed";
    return null;
}

export class SignupBlockedError extends Error {
    constructor(public readonly reason: SignupBlockReason) {
        super(reason === "signups_closed" ? "New sign-ups are closed." : "Email domain not allowed.");
        this.name = "SignupBlockedError";
    }
}

export function parseDomainList(raw: string): { domains: string[]; invalid: string[] } {
    const parts = raw
        .split(/[\s,;]+/)
        .map(p => p.trim().toLowerCase().replace(/^@/, ""))
        .filter(Boolean);
    const domains: string[] = [];
    const invalid: string[] = [];
    for (const p of parts) {
        if (DOMAIN_RE.test(p)) {
            if (!domains.includes(p)) domains.push(p);
        } else {
            invalid.push(p);
        }
    }
    return { domains, invalid };
}

interface OnboardingStepDescriptor {
    key: "step-1" | "step-2" | "step-3";
    label: string;
}

export function onboardingStepsFor(
    policy: PlatformPolicy,
    user: SafeUserDto,
): OnboardingStepDescriptor[] {
    const steps: OnboardingStepDescriptor[] = [{ key: "step-1", label: "Terms & name" }];
    if (policy.requireProfileStep) steps.push({ key: "step-2", label: "Designation & company" });
    if (isPlanStepRequired(policy, user)) steps.push({ key: "step-3", label: "Choose plan" });
    return steps;
}

/**
 * The lowest extension version that gets a lease, or null for any version.
 * `published` is the newest version on both stores (null when a store didn't
 * answer); "latest" then falls back to `QUICKDB_MIN_CLIENT_VERSION`, and
 * "version" without a version means any.
 */
export function requiredExtensionVersion(
    policy: Pick<PlatformPolicy, "minExtension">,
    published: string | null,
    envFloor: string,
): string | null {
    const floor = VERSION_RE.test(envFloor) ? envFloor : null;
    switch (policy.minExtension.mode) {
        case "any":
            return null;
        case "version":
            return policy.minExtension.version || null;
        default:
            return published ?? floor;
    }
}

/**
 * Whether a client must update before it gets a lease. The desktop app has its
 * own version numbers and is never held to the extension's. A client that
 * sent no version (or not a plain x.y.z) counts as outdated.
 */
export function extensionUpdateRequired(input: {
    clientVersion: string | null | undefined;
    client?: "vscode" | "desktop";
    required: string | null;
}): boolean {
    if (!input.required || input.client === "desktop") return false;
    const cmp = compareVersions(input.clientVersion ?? "", input.required);
    return cmp === null || cmp < 0;
}
