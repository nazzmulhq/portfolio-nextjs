import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, withTransaction } from "../db";
import { invalidateEntitlementCache } from "./entitlementService";
import { syncUserEntitlementsFromPlan } from "./onboardingService";
import { revokeAllUserSessions, revokeDeviceForUser } from "./sessionService";
import { toBool, type UserRow } from "./types";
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
        await Promise.all([
            queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM users`),
            queryOne<{ cnt: number }>(
                `SELECT COUNT(*) AS cnt FROM subscriptions WHERE status IN ('active', 'trialing')`,
            ),
            queryOne<{ cnt: number }>(
                `SELECT COUNT(*) AS cnt FROM extension_devices WHERE is_active = TRUE`,
            ),
            queryOne<{ cnt: number }>(
                `SELECT COUNT(*) AS cnt FROM security_events WHERE created_at > DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 7 DAY)`,
            ),
            queryRows<{
                id: string;
                action: string;
                resource_type: string;
                ip_address: string | null;
                created_at: Date | string;
            }>(
                `SELECT id, action, resource_type, ip_address, created_at
                 FROM audit_logs ORDER BY created_at DESC LIMIT 10`,
            ),
            queryRows<{
                id: string;
                event_type: string;
                severity: string;
                ip_address: string | null;
                request_path: string | null;
                created_at: Date | string;
            }>(
                `SELECT id, event_type, severity, ip_address, request_path, created_at
                 FROM security_events ORDER BY created_at DESC LIMIT 10`,
            ),
        ]);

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
    const orderClause = resolveSafeUserSortClause(input.sort);
    const searchVal = input.search?.trim();
    const whereClause = searchVal ? `WHERE u.email LIKE ? OR u.name LIKE ?` : "";
    const params = searchVal ? [`%${searchVal}%`, `%${searchVal}%`] : [];

    return queryRows<{
        id: string;
        email: string;
        name: string | null;
        designation: string | null;
        onboarding_completed: number | boolean;
        is_active: number | boolean;
        mfa_enabled: number | boolean;
        created_at: Date | string;
        plan_code: string | null;
        sub_status: string | null;
    }>(
        `SELECT u.id, u.email, u.name, u.designation, u.onboarding_completed, u.is_active, u.mfa_enabled, u.created_at,
                (SELECT p.code FROM subscriptions s INNER JOIN subscription_plans p ON p.id = s.plan_id
                 WHERE s.user_id = u.id ORDER BY s.updated_at DESC LIMIT 1) AS plan_code,
                (SELECT s.status FROM subscriptions s
                 WHERE s.user_id = u.id ORDER BY s.updated_at DESC LIMIT 1) AS sub_status
         FROM users u
         ${whereClause}
         ORDER BY ${orderClause}
         LIMIT 100`,
        params,
    );
}

export async function getAdminUserDetail(userId: string) {
    const userRow = await queryOne<UserRow>(`SELECT * FROM users WHERE id = ?`, [userId]);
    if (!userRow) return null;
    const user = await toSafeUserDto(userRow);

    const [devices, subscriptions, entitlements, roles] = await Promise.all([
        queryRows<{
            id: string;
            device_name: string;
            platform: string;
            extension_version: string;
            is_active: number | boolean;
            last_seen_at: Date | string;
        }>(
            `SELECT id, device_name, platform, extension_version, is_active, last_seen_at
             FROM extension_devices WHERE user_id = ? ORDER BY last_seen_at DESC`,
            [userId],
        ),
        queryRows<{
            id: string;
            plan_code: string;
            plan_name: string;
            status: string;
            current_period_end: Date | string | null;
            cancel_at_period_end: number | boolean;
        }>(
            `SELECT s.id, p.code AS plan_code, p.name AS plan_name, s.status, s.current_period_end, s.cancel_at_period_end
             FROM subscriptions s
             INNER JOIN subscription_plans p ON p.id = s.plan_id
             WHERE s.user_id = ?
             ORDER BY s.updated_at DESC`,
            [userId],
        ),
        queryRows<{
            feature_key: string;
            is_enabled: number | boolean;
            limit_value: number | null;
            source: string;
        }>(
            `SELECT feature_key, is_enabled, limit_value, source
             FROM user_entitlements WHERE user_id = ? ORDER BY feature_key ASC`,
            [userId],
        ),
        queryRows<{ id: string; code: string; name: string }>(
            `SELECT id, code, name FROM roles ORDER BY code ASC`,
        ),
    ]);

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
    await executeSql(
        `UPDATE users SET is_active = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [input.isActive, input.targetUserId],
    );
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
    const role = await queryOne<{ id: string }>(`SELECT id FROM roles WHERE code = ?`, [
        input.roleCode,
    ]);
    if (!role) throw new Error("Role not found.");

    await executeSql(
        `INSERT IGNORE INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
        [input.targetUserId, role.id],
    );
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
    return queryRows<{
        id: string;
        user_id: string;
        user_email: string;
        device_name: string;
        platform: string;
        extension_version: string;
        is_active: number | boolean;
        last_seen_at: Date | string;
    }>(
        `SELECT d.id, d.user_id, u.email AS user_email, d.device_name, d.platform, d.extension_version, d.is_active, d.last_seen_at
         FROM extension_devices d
         INNER JOIN users u ON u.id = d.user_id
         ORDER BY d.last_seen_at DESC
         LIMIT 100`,
    );
}

export async function adminRevokeDevice(input: {
    actorUserId: string;
    deviceId: string;
    ipAddress?: string;
}): Promise<void> {
    const dev = await queryOne<{ user_id: string }>(
        `SELECT user_id FROM extension_devices WHERE id = ?`,
        [input.deviceId],
    );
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
    return queryRows<{
        id: string;
        user_id: string;
        user_email: string;
        plan_code: string;
        plan_name: string;
        status: string;
        current_period_end: Date | string | null;
        cancel_at_period_end: number | boolean;
        updated_at: Date | string;
    }>(
        `SELECT s.id, s.user_id, u.email AS user_email, p.code AS plan_code, p.name AS plan_name,
                s.status, s.current_period_end, s.cancel_at_period_end, s.updated_at
         FROM subscriptions s
         INNER JOIN users u ON u.id = s.user_id
         INNER JOIN subscription_plans p ON p.id = s.plan_id
         ORDER BY s.updated_at DESC
         LIMIT 100`,
    );
}

export async function adminChangeUserPlan(input: {
    actorUserId: string;
    targetUserId: string;
    planCode: "free" | "pro" | "enterprise";
    ipAddress?: string;
}): Promise<void> {
    const plan = await queryOne<{ id: string }>(
        `SELECT id FROM subscription_plans WHERE code = ? AND is_active = TRUE`,
        [input.planCode],
    );
    if (!plan) throw new Error("Target plan not found.");

    const target = await findUserById(input.targetUserId);
    if (!target) throw new Error("User not found.");

    await withTransaction(async tx => {
        await tx.executeSql(
            `UPDATE subscriptions SET status = 'canceled', updated_at = UTC_TIMESTAMP(6)
             WHERE user_id = ? AND status IN ('active', 'trialing')`,
            [input.targetUserId],
        );
        await tx.executeSql(
            `INSERT INTO subscriptions
             (id, user_id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
             VALUES (?, ?, ?, 'active', UTC_TIMESTAMP(6), DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 365 DAY), FALSE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [randomUuid(), input.targetUserId, plan.id],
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
    return queryRows<{
        id: string;
        plan_code: string;
        plan_name: string;
        feature_key: string;
        is_enabled: number | boolean;
        limit_value: number | null;
    }>(
        `SELECT pf.id, p.code AS plan_code, p.name AS plan_name, pf.feature_key, pf.is_enabled, pf.limit_value
         FROM plan_features pf
         INNER JOIN subscription_plans p ON p.id = pf.plan_id
         ORDER BY p.price_cents ASC, pf.feature_key ASC`,
    );
}

export async function adminTogglePlanFeature(input: {
    actorUserId: string;
    featureId: string;
    ipAddress?: string;
}): Promise<void> {
    const row = await queryOne<{ id: string; plan_id: string; feature_key: string; is_enabled: number | boolean }>(
        `SELECT id, plan_id, feature_key, is_enabled FROM plan_features WHERE id = ?`,
        [input.featureId],
    );
    if (!row) throw new Error("Feature flag not found.");
    const nextEnabled = !toBool(row.is_enabled);

    await executeSql(
        `UPDATE plan_features SET is_enabled = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [nextEnabled, input.featureId],
    );

    const affectedUsers = await queryRows<{ user_id: string }>(
        `SELECT DISTINCT user_id FROM subscriptions WHERE plan_id = ? AND status IN ('active', 'trialing')`,
        [row.plan_id],
    );
    for (const u of affectedUsers) {
        await executeSql(
            `UPDATE user_entitlements
             SET is_enabled = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE user_id = ? AND feature_key = ? AND source != 'admin_override'`,
            [nextEnabled, u.user_id, row.feature_key],
        );
        await invalidateEntitlementCache(u.user_id);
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
    return queryRows<{
        id: string;
        actor_user_id: string | null;
        target_user_id: string | null;
        action: string;
        resource_type: string;
        resource_id: string | null;
        details_json: string | Record<string, unknown> | null;
        ip_address: string | null;
        created_at: Date | string;
    }>(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?`, [limit]);
}

export async function listGlobalLoginHistory(limit = 100) {
    return queryRows<{
        id: string;
        user_id: string | null;
        email: string | null;
        provider: string;
        surface: string;
        status: string;
        ip_address: string | null;
        created_at: Date | string;
    }>(`SELECT * FROM login_history ORDER BY created_at DESC LIMIT ?`, [limit]);
}

export async function listSecurityEvents(limit = 100) {
    return queryRows<{
        id: string;
        event_type: string;
        severity: string;
        user_id: string | null;
        ip_address: string | null;
        request_path: string | null;
        metadata_json: string | Record<string, unknown> | null;
        created_at: Date | string;
    }>(`SELECT * FROM security_events ORDER BY created_at DESC LIMIT ?`, [limit]);
}
