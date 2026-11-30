import { executeSql, queryOne, queryRows } from "../db";

export const adminRepository = {
    async getOverviewCountsAndRecents() {
        return Promise.all([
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
    },

    async listUsers(input: { search?: string; orderByClause: string }) {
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
             ORDER BY ${input.orderByClause}
             LIMIT 100`,
            params,
        );
    },

    async getUserDetailCollections(userId: string) {
        return Promise.all([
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
    },

    async findRoleByCode(roleCode: string) {
        return queryOne<{ id: string }>(`SELECT id FROM roles WHERE code = ?`, [roleCode]);
    },

    async assignRoleToUser(userId: string, roleId: string): Promise<void> {
        await executeSql(
            `INSERT IGNORE INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
            [userId, roleId],
        );
    },

    async listAllDevices() {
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
    },

    async findDeviceOwner(deviceId: string) {
        return queryOne<{ user_id: string }>(`SELECT user_id FROM extension_devices WHERE id = ?`, [
            deviceId,
        ]);
    },

    async listAllSubscriptions() {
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
    },

    async listPlanFeaturesMatrix() {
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
    },

    async findPlanFeatureById(featureId: string) {
        return queryOne<{
            id: string;
            plan_id: string;
            feature_key: string;
            is_enabled: number | boolean;
        }>(`SELECT id, plan_id, feature_key, is_enabled FROM plan_features WHERE id = ?`, [
            featureId,
        ]);
    },

    async updatePlanFeatureFlag(
        featureId: string,
        planId: string,
        featureKey: string,
        nextEnabled: boolean,
    ): Promise<string[]> {
        await executeSql(
            `UPDATE plan_features SET is_enabled = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [nextEnabled, featureId],
        );
        const affected = await queryRows<{ user_id: string }>(
            `SELECT DISTINCT user_id FROM subscriptions WHERE plan_id = ? AND status IN ('active', 'trialing')`,
            [planId],
        );
        for (const u of affected) {
            await executeSql(
                `UPDATE user_entitlements
                 SET is_enabled = ?, updated_at = UTC_TIMESTAMP(6)
                 WHERE user_id = ? AND feature_key = ? AND source != 'admin_override'`,
                [nextEnabled, u.user_id, featureKey],
            );
        }
        return affected.map(u => u.user_id);
    },

    async listAuditLogs(limit = 100) {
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
    },

    async listLoginHistory(limit = 100) {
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
    },

    async listSecurityEvents(limit = 100) {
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
    },
};
