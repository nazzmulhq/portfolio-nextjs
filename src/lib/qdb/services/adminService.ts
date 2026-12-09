import { BUILTIN_FEATURE_KEYS } from "../catalog";
import { isCustomFeatureKey } from "./customFeatureService";
import { randomUuid } from "../crypto";
import { withTransaction } from "../db";
import { adminRepository, entitlementRepository, userRepository } from "../repositories";
import { normalizeEmail } from "../sanitize";
import { invalidateEntitlementCache, invalidatePlanCatalogCache } from "./entitlementService";
import { syncUserEntitlementsFromPlan } from "./onboardingService";
import { revokeAllUserSessions, revokeDeviceForUser } from "./sessionService";
import { toBool, toIso } from "./types";
import { findUserById, recordAuditLog, toSafeUserDto } from "./userService";

const USERS_PAGE_SIZE = 25;

// Strict allowlist for dynamic ORDER BY (prevents SQLi)
const ALLOWED_USER_SORT_COLUMNS: Record<string, string> = {
    created_at: "u.created_at DESC",
    updated_at: "u.updated_at DESC",
    email: "u.email ASC",
    name: "u.name ASC",
};

export function resolveSafeUserSortClause(sortKey: string | null | undefined): string {
    // Own keys only: `?sort=constructor` must not resolve to Object.prototype members.
    if (!sortKey || !Object.hasOwn(ALLOWED_USER_SORT_COLUMNS, sortKey)) {
        return ALLOWED_USER_SORT_COLUMNS.created_at;
    }
    return ALLOWED_USER_SORT_COLUMNS[sortKey];
}

function monthlyCents(priceCents: number, interval: string): number {
    return interval === "year" ? Math.round(priceCents / 12) : priceCents;
}

export async function getAdminOverviewStats() {
    const [
        [usersCount, activeSubsCount, activeDevicesCount, secEventsCount, recentAudits, recentEvents],
        [newUsers, planRows, signupRows, loginRow],
    ] = await Promise.all([
        adminRepository.getOverviewCountsAndRecents(),
        adminRepository.getGrowthAndPlanMetrics(),
    ]);

    const planMix = planRows.map(r => ({
        planId: r.plan_id,
        code: r.code,
        name: r.name,
        active: Number(r.active_cnt ?? 0),
        trialing: Number(r.trial_cnt ?? 0),
        priceCents: Number(r.price_cents),
        currency: r.currency,
        billingInterval: r.billing_interval,
    }));
    const mrrCents = planMix.reduce(
        (sum, p) => sum + p.active * monthlyCents(p.priceCents, p.billingInterval),
        0,
    );

    const signupsByDay = new Map<string, number>();
    for (const row of signupRows) {
        const key = (toIso(row.day) || "").slice(0, 10);
        signupsByDay.set(key, Number(row.cnt));
    }
    const signups14d: { day: string; count: number }[] = [];
    for (let i = 13; i >= 0; i -= 1) {
        const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
        signups14d.push({ day, count: signupsByDay.get(day) ?? 0 });
    }

    return {
        totalUsers: Number(usersCount?.cnt ?? 0),
        newUsers7d: Number(newUsers?.cnt ?? 0),
        activeSubscriptions: Number(activeSubsCount?.cnt ?? 0),
        activeDevices: Number(activeDevicesCount?.cnt ?? 0),
        securityEvents7d: Number(secEventsCount?.cnt ?? 0),
        loginsOk24h: Number(loginRow?.ok_cnt ?? 0),
        loginsFailed24h: Number(loginRow?.fail_cnt ?? 0),
        mrrCents,
        planMix,
        signups14d,
        recentAudits,
        recentEvents,
    };
}

export async function listAdminUsersPage(input: {
    search?: string;
    sort?: string;
    status?: string;
    planCode?: string;
    page?: number;
}) {
    const page = Math.max(1, Math.trunc(input.page || 1));
    const status = (["active", "suspended", "pending", "admins"] as const).find(
        s => s === input.status,
    );
    const { rows, total } = await adminRepository.listUsersPage({
        search: input.search,
        status,
        planCode: input.planCode || undefined,
        orderByClause: resolveSafeUserSortClause(input.sort),
        limit: USERS_PAGE_SIZE,
        offset: (page - 1) * USERS_PAGE_SIZE,
    });
    const roleRows = await adminRepository.listRoleCodesForUsers(rows.map(r => r.id));
    const rolesByUser = new Map<string, string[]>();
    for (const r of roleRows) {
        rolesByUser.set(r.user_id, [...(rolesByUser.get(r.user_id) ?? []), r.code]);
    }
    return {
        rows: rows.map(r => ({ ...r, roles: rolesByUser.get(r.id) ?? [] })),
        total,
        page,
        pageCount: Math.max(1, Math.ceil(total / USERS_PAGE_SIZE)),
    };
}

export async function getAdminUserDetail(userId: string) {
    const userRow = await userRepository.findById(userId);
    if (!userRow) return null;
    const user = await toSafeUserDto(userRow);

    const [devices, subscriptions, entitlements, roles] =
        await adminRepository.getUserDetailCollections(userId);

    return { user, devices, subscriptions, entitlements, availableRoles: roles };
}

export async function adminSetUserActiveState(input: {
    actorUserId: string;
    targetUserId: string;
    isActive: boolean;
    ipAddress?: string;
}): Promise<void> {
    if (input.actorUserId === input.targetUserId && !input.isActive) {
        throw new AdminActionError("self_suspend", "Administrators cannot suspend their own account.");
    }
    await userRepository.setActiveState(input.targetUserId, input.isActive);
    if (!input.isActive) {
        await revokeAllUserSessions(input.targetUserId);
    }
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: input.isActive ? "ADMIN_USER_ACTIVATED" : "ADMIN_USER_SUSPENDED",
        resourceType: "users",
        resourceId: input.targetUserId,
        ipAddress: input.ipAddress,
    });
}

export class AdminActionError extends Error {
    constructor(public readonly code: string, message: string) {
        super(message);
        this.name = "AdminActionError";
    }
}

/**
 * Sets the user's single RBAC role (replacing any previous ones), so demotion
 * works. Only super admins can grant or revoke admin-level roles.
 */
export async function adminSetUserRole(input: {
    actorUserId: string;
    actorRoles: string[];
    targetUserId: string;
    roleCode: string;
    ipAddress?: string;
}): Promise<void> {
    if (input.actorUserId === input.targetUserId) {
        throw new AdminActionError("self_role_change", "Administrators cannot change their own role.");
    }
    const target = await findUserById(input.targetUserId);
    if (!target) throw new AdminActionError("user_not_found", "User not found.");

    const actorIsSuper = input.actorRoles.includes("super_admin");
    const touchesPrivileged =
        ["super_admin", "admin"].includes(input.roleCode) ||
        target.roles.some(r => r === "super_admin" || r === "admin");
    if (touchesPrivileged && !actorIsSuper) {
        throw new AdminActionError(
            "super_admin_required",
            "Only a super administrator can grant or revoke administrator roles.",
        );
    }
    if (target.roles.includes("super_admin") && input.roleCode !== "super_admin") {
        const remaining = await adminRepository.countUsersWithRole("super_admin");
        if (remaining <= 1) {
            throw new AdminActionError("last_super_admin", "The last super administrator cannot be demoted.");
        }
    }

    const role = await adminRepository.findRoleByCode(input.roleCode);
    if (!role) throw new AdminActionError("invalid_role", "Role not found.");

    await adminRepository.replaceUserRoles(input.targetUserId, role.id);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: "ADMIN_ROLE_SET",
        resourceType: "user_roles",
        details: { role_code: input.roleCode, previous: target.roles },
        ipAddress: input.ipAddress,
    });
}

/**
 * Pre-creates an account so the person can sign in even while public sign-ups
 * are closed or their domain is outside the allowlist.
 */
export async function adminInviteUser(input: {
    actorUserId: string;
    email: string;
    name?: string;
    planCode?: string;
    ipAddress?: string;
}): Promise<{ userId: string; existed: boolean }> {
    const email = normalizeEmail(input.email);
    const result = await withTransaction(async tx => {
        const existing = await userRepository.findByEmailForUpdate(email, tx);
        if (existing) return { userId: existing.id, existed: true };
        const userId = randomUuid();
        await userRepository.createUser(
            { id: userId, email, name: input.name?.trim().slice(0, 100) || null },
            tx,
        );
        await userRepository.ensureUserDefaults(userId, tx);
        return { userId, existed: false };
    });

    if (!result.existed) {
        await recordAuditLog({
            actorUserId: input.actorUserId,
            targetUserId: result.userId,
            action: "ADMIN_USER_INVITED",
            resourceType: "users",
            resourceId: result.userId,
            details: { email },
            ipAddress: input.ipAddress,
        });
    }
    if (input.planCode) {
        await adminChangeUserPlan({
            actorUserId: input.actorUserId,
            targetUserId: result.userId,
            planCode: input.planCode,
            durationDays: null,
            ipAddress: input.ipAddress,
        });
    }
    return result;
}

export async function listAdminDevices() {
    return adminRepository.listAllDevices();
}

export async function adminRevokeDevice(input: {
    actorUserId: string;
    deviceId: string;
    ipAddress?: string;
}): Promise<void> {
    const dev = await adminRepository.findDeviceOwner(input.deviceId);
    if (!dev) throw new Error("Device not found.");
    await revokeDeviceForUser(input.deviceId, dev.user_id);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: dev.user_id,
        action: "ADMIN_DEVICE_REVOKED",
        resourceType: "extension_devices",
        resourceId: input.deviceId,
        ipAddress: input.ipAddress,
    });
}

export async function listAdminSubscriptions(filter: {
    status?: string;
    planCode?: string;
    search?: string;
} = {}) {
    return adminRepository.listSubscriptionsFiltered(filter);
}

/**
 * Grants a plan without payment. `durationDays: null` means it never expires
 * in practice (10 years).
 */
export async function adminChangeUserPlan(input: {
    actorUserId: string;
    targetUserId: string;
    planCode: string;
    durationDays: number | null;
    ipAddress?: string;
}): Promise<void> {
    const plan = await entitlementRepository.findActivePlanByCode(input.planCode);
    if (!plan) throw new AdminActionError("invalid_plan", "Target plan not found or archived.");

    const target = await findUserById(input.targetUserId);
    if (!target) throw new AdminActionError("user_not_found", "User not found.");

    const days = input.durationDays ?? 3650;
    await withTransaction(async tx => {
        await entitlementRepository.cancelActiveSubscriptions(input.targetUserId, tx);
        await entitlementRepository.insertSubscription(
            {
                id: randomUuid(),
                userId: input.targetUserId,
                planId: plan.id,
                stripeCustomerId: null,
                stripeSubscriptionId: null,
                status: "active",
                periodEndDays: days,
            },
            tx,
        );
        await syncUserEntitlementsFromPlan(tx, input.targetUserId, plan.id, "plan");
    });

    await invalidateEntitlementCache(input.targetUserId);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: "ADMIN_PLAN_CHANGED",
        resourceType: "subscriptions",
        details: { plan_code: input.planCode, duration_days: input.durationDays },
        ipAddress: input.ipAddress,
    });
}

/** Feature matrix: switch one tool, permission or custom feature on or off for a whole plan and its current members. */
export async function adminSetPlanTool(input: {
    actorUserId: string;
    planId: string;
    featureKey: string;
    enabled: boolean;
    ipAddress?: string;
}): Promise<boolean> {
    if (!BUILTIN_FEATURE_KEYS.includes(input.featureKey) && !(await isCustomFeatureKey(input.featureKey))) return false;
    const plan = await entitlementRepository.findPlanById(input.planId);
    if (!plan) return false;

    const affectedUsers = await adminRepository.setPlanFeatureEnabled(input.planId, input.featureKey, input.enabled);
    invalidatePlanCatalogCache();
    for (const userId of affectedUsers) {
        await invalidateEntitlementCache(userId);
    }

    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLAN_FEATURE_TOGGLED",
        resourceType: "plan_features",
        resourceId: input.planId,
        details: { plan_code: plan.code, feature_key: input.featureKey, is_enabled: input.enabled },
        ipAddress: input.ipAddress,
    });
    return true;
}

export async function listAuditLogs(limit = 100, search = "") {
    return adminRepository.listAuditLogs(limit, search);
}

export async function listGlobalLoginHistory(limit = 100, status = "") {
    return adminRepository.listLoginHistory(limit, status);
}

export async function listSecurityEvents(limit = 100, severity = "") {
    const allowed = ["low", "medium", "high", "critical"];
    return adminRepository.listSecurityEvents(limit, allowed.includes(severity) ? severity : "");
}
