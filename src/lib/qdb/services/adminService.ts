import { randomUuid } from "../crypto";
import { withTransaction } from "../db";
import { adminRepository, entitlementRepository, userRepository } from "../repositories";
import { invalidateEntitlementCache } from "./entitlementService";
import { syncUserEntitlementsFromPlan } from "./onboardingService";
import { revokeAllUserSessions, revokeDeviceForUser } from "./sessionService";
import { toBool } from "./types";
import { findUserById, recordAuditLog, toSafeUserDto } from "./userService";

// Strict allowlist for dynamic ORDER BY (prevents SQLi)
const ALLOWED_USER_SORT_COLUMNS: Record<string, string> = {
    created_at: "u.created_at DESC",
    updated_at: "u.updated_at DESC",
    email: "u.email ASC",
    name: "u.name ASC",
};

export function resolveSafeUserSortClause(sortKey: string | null | undefined): string {
    if (!sortKey) return ALLOWED_USER_SORT_COLUMNS.created_at;
    return ALLOWED_USER_SORT_COLUMNS[sortKey] || ALLOWED_USER_SORT_COLUMNS.created_at;
}

export async function getAdminOverviewStats() {
    const [usersCount, activeSubsCount, activeDevicesCount, secEventsCount, recentAudits, recentEvents] =
        await adminRepository.getOverviewCountsAndRecents();

    return {
        totalUsers: Number(usersCount?.cnt ?? 0),
        activeSubscriptions: Number(activeSubsCount?.cnt ?? 0),
        activeDevices: Number(activeDevicesCount?.cnt ?? 0),
        securityEvents7d: Number(secEventsCount?.cnt ?? 0),
        recentAudits,
        recentEvents,
    };
}

export async function listAdminUsers(input: { search?: string; sort?: string }) {
    const orderByClause = resolveSafeUserSortClause(input.sort);
    return adminRepository.listUsers({
        search: input.search,
        orderByClause,
    });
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
        throw new Error("Administrators cannot suspend their own account.");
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

export async function adminAssignRole(input: {
    actorUserId: string;
    targetUserId: string;
    roleCode: string;
    ipAddress?: string;
}): Promise<void> {
    // Prevent self role escalation
    if (input.actorUserId === input.targetUserId) {
        throw new Error("Administrators cannot modify their own RBAC roles.");
    }
    const role = await adminRepository.findRoleByCode(input.roleCode);
    if (!role) throw new Error("Role not found.");

    await adminRepository.assignRoleToUser(input.targetUserId, role.id);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: "ADMIN_ROLE_ASSIGNED",
        resourceType: "user_roles",
        details: { role_code: input.roleCode },
        ipAddress: input.ipAddress,
    });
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

export async function listAdminSubscriptions() {
    return adminRepository.listAllSubscriptions();
}

export async function adminChangeUserPlan(input: {
    actorUserId: string;
    targetUserId: string;
    planCode: "free" | "pro" | "enterprise";
    ipAddress?: string;
}): Promise<void> {
    const plan = await entitlementRepository.findActivePlanByCode(input.planCode);
    if (!plan) throw new Error("Target plan not found.");

    const target = await findUserById(input.targetUserId);
    if (!target) throw new Error("User not found.");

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
                periodEndDays: 365,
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
        details: { plan_code: input.planCode },
        ipAddress: input.ipAddress,
    });
}

export async function listPlanFeaturesMatrix() {
    return adminRepository.listPlanFeaturesMatrix();
}

export async function adminTogglePlanFeature(input: {
    actorUserId: string;
    featureId: string;
    ipAddress?: string;
}): Promise<void> {
    const row = await adminRepository.findPlanFeatureById(input.featureId);
    if (!row) throw new Error("Feature flag not found.");
    const nextEnabled = !toBool(row.is_enabled);

    const affectedUsers = await adminRepository.updatePlanFeatureFlag(
        input.featureId,
        row.plan_id,
        row.feature_key,
        nextEnabled,
    );
    for (const userId of affectedUsers) {
        await invalidateEntitlementCache(userId);
    }

    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLAN_FEATURE_TOGGLED",
        resourceType: "plan_features",
        resourceId: input.featureId,
        details: { feature_key: row.feature_key, is_enabled: nextEnabled },
        ipAddress: input.ipAddress,
    });
}

export async function listAuditLogs(limit = 100) {
    return adminRepository.listAuditLogs(limit);
}

export async function listGlobalLoginHistory(limit = 100) {
    return adminRepository.listLoginHistory(limit);
}

export async function listSecurityEvents(limit = 100) {
    return adminRepository.listSecurityEvents(limit);
}
