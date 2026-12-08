import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, withTransaction } from "../db";

export interface PlanFeatureInput {
    featureKey: string;
    enabled: boolean;
    limitValue: number | null;
    availableFrom: Date | null;
    availableUntil: Date | null;
    minVersion: string | null;
}

function safeLimit(limit: number, max = 500): number {
    return Math.max(1, Math.min(max, Math.trunc(limit) || 1));
}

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

    async listAuditLogs(limit = 100, search = "") {
        const term = search.trim();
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
            actor_email: string | null;
            target_email: string | null;
        }>(
            `SELECT a.*, actor.email AS actor_email, target.email AS target_email
             FROM audit_logs a
             LEFT JOIN users actor ON actor.id = a.actor_user_id
             LEFT JOIN users target ON target.id = a.target_user_id
             ${term ? "WHERE a.action LIKE ? OR a.resource_type LIKE ? OR actor.email LIKE ? OR target.email LIKE ?" : ""}
             ORDER BY a.created_at DESC LIMIT ${safeLimit(limit)}`,
            term ? [`%${term}%`, `%${term}%`, `%${term}%`, `%${term}%`] : [],
        );
    },

    async listLoginHistory(limit = 100, status = "") {
        return queryRows<{
            id: string;
            user_id: string | null;
            email: string | null;
            provider: string;
            surface: string;
            status: string;
            ip_address: string | null;
            created_at: Date | string;
        }>(
            `SELECT * FROM login_history
             ${status === "success" ? "WHERE status = 'success'" : status === "failed" ? "WHERE status <> 'success'" : ""}
             ORDER BY created_at DESC LIMIT ${safeLimit(limit)}`,
        );
    },

    async listSecurityEvents(limit = 100, severity = "") {
        return queryRows<{
            id: string;
            event_type: string;
            severity: string;
            user_id: string | null;
            ip_address: string | null;
            request_path: string | null;
            metadata_json: string | Record<string, unknown> | null;
            created_at: Date | string;
        }>(
            `SELECT * FROM security_events
             ${severity ? "WHERE severity = ?" : ""}
             ORDER BY created_at DESC LIMIT ${safeLimit(limit)}`,
            severity ? [severity] : [],
        );
    },
    // ── Users (paginated) ──
    async listUsersPage(input: {
        search?: string;
        status?: "active" | "suspended" | "pending" | "admins";
        planCode?: string;
        orderByClause: string;
        limit: number;
        offset: number;
    }) {
        const where: string[] = [];
        const params: unknown[] = [];
        const searchVal = input.search?.trim();
        if (searchVal) {
            where.push("(u.email LIKE ? OR u.name LIKE ?)");
            params.push(`%${searchVal}%`, `%${searchVal}%`);
        }
        if (input.status === "active") where.push("u.is_active = TRUE");
        if (input.status === "suspended") where.push("u.is_active = FALSE");
        if (input.status === "pending") where.push("u.onboarding_completed = FALSE");
        if (input.status === "admins") {
            where.push(`EXISTS (SELECT 1 FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id
                         WHERE ur.user_id = u.id AND r.code IN ('super_admin', 'admin', 'support'))`);
        }
        if (input.planCode) {
            where.push("p.code = ?");
            params.push(input.planCode);
        }
        const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
        const fromSql = `FROM users u
             LEFT JOIN subscriptions s ON s.id = (
                 SELECT s2.id FROM subscriptions s2 WHERE s2.user_id = u.id ORDER BY s2.updated_at DESC LIMIT 1
             )
             LEFT JOIN subscription_plans p ON p.id = s.plan_id`;
        // LIMIT/OFFSET are inlined: mysql2 prepared statements reject numeric LIMIT params on MySQL 8.0.22+.
        const limit = Math.max(1, Math.min(200, Math.trunc(input.limit)));
        const offset = Math.max(0, Math.trunc(input.offset));

        const [rows, countRow] = await Promise.all([
            queryRows<{
                id: string;
                email: string;
                name: string | null;
                designation: string | null;
                onboarding_completed: number | boolean;
                is_active: number | boolean;
                mfa_enabled: number | boolean;
                created_at: Date | string;
                plan_code: string | null;
                plan_name: string | null;
                sub_status: string | null;
            }>(
                `SELECT u.id, u.email, u.name, u.designation, u.onboarding_completed, u.is_active, u.mfa_enabled,
                        u.created_at, p.code AS plan_code, p.name AS plan_name, s.status AS sub_status
                 ${fromSql}
                 ${whereSql}
                 ORDER BY ${input.orderByClause}
                 LIMIT ${limit} OFFSET ${offset}`,
                params,
            ),
            queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt ${fromSql} ${whereSql}`, params),
        ]);
        return { rows, total: Number(countRow?.cnt ?? 0) };
    },

    async listRoleCodesForUsers(userIds: string[]) {
        if (userIds.length === 0) return [];
        const placeholders = userIds.map(() => "?").join(", ");
        return queryRows<{ user_id: string; code: string }>(
            `SELECT ur.user_id, r.code FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id
             WHERE ur.user_id IN (${placeholders})`,
            userIds,
        );
    },

    async replaceUserRoles(userId: string, roleId: string): Promise<void> {
        await withTransaction(async tx => {
            await tx.executeSql(`DELETE FROM user_roles WHERE user_id = ?`, [userId]);
            await tx.executeSql(
                `INSERT INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
                [userId, roleId],
            );
        });
    },

    async countUsersWithRole(roleCode: string): Promise<number> {
        const row = await queryOne<{ cnt: number }>(
            `SELECT COUNT(DISTINCT ur.user_id) AS cnt FROM user_roles ur
             INNER JOIN roles r ON r.id = ur.role_id
             INNER JOIN users u ON u.id = ur.user_id
             WHERE r.code = ? AND u.is_active = TRUE`,
            [roleCode],
        );
        return Number(row?.cnt ?? 0);
    },

    // ── Overview metrics ──
    async getGrowthAndPlanMetrics() {
        return Promise.all([
            queryOne<{ cnt: number }>(
                `SELECT COUNT(*) AS cnt FROM users WHERE created_at > DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 7 DAY)`,
            ),
            queryRows<{
                plan_id: string;
                code: string;
                name: string;
                price_cents: number;
                currency: string;
                billing_interval: string;
                active_cnt: number;
                trial_cnt: number;
            }>(
                `SELECT p.id AS plan_id, p.code, p.name, p.price_cents, p.currency, p.billing_interval,
                        SUM(s.status = 'active') AS active_cnt, SUM(s.status = 'trialing') AS trial_cnt
                 FROM subscriptions s
                 INNER JOIN subscription_plans p ON p.id = s.plan_id
                 WHERE s.status IN ('active', 'trialing')
                   AND (s.current_period_end IS NULL OR s.current_period_end > UTC_TIMESTAMP(6))
                 GROUP BY p.id, p.code, p.name, p.price_cents, p.currency, p.billing_interval
                 ORDER BY active_cnt DESC`,
            ),
            queryRows<{ day: Date | string; cnt: number }>(
                `SELECT DATE(created_at) AS day, COUNT(*) AS cnt FROM users
                 WHERE created_at > DATE_SUB(UTC_DATE(), INTERVAL 13 DAY)
                 GROUP BY DATE(created_at) ORDER BY day ASC`,
            ),
            queryOne<{ ok_cnt: number; fail_cnt: number }>(
                `SELECT SUM(status = 'success') AS ok_cnt, SUM(status <> 'success') AS fail_cnt
                 FROM login_history WHERE created_at > DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 DAY)`,
            ),
        ]);
    },

    // ── Subscriptions (filtered) ──
    async listSubscriptionsFiltered(input: { status?: string; planCode?: string; search?: string }) {
        const where: string[] = [];
        const params: unknown[] = [];
        if (input.status) {
            where.push("s.status = ?");
            params.push(input.status);
        }
        if (input.planCode) {
            where.push("p.code = ?");
            params.push(input.planCode);
        }
        if (input.search?.trim()) {
            where.push("u.email LIKE ?");
            params.push(`%${input.search.trim()}%`);
        }
        return queryRows<{
            id: string;
            user_id: string;
            user_email: string;
            plan_code: string;
            plan_name: string;
            price_cents: number;
            currency: string;
            billing_interval: string;
            status: string;
            stripe_subscription_id: string | null;
            current_period_end: Date | string | null;
            cancel_at_period_end: number | boolean;
            updated_at: Date | string;
        }>(
            `SELECT s.id, s.user_id, u.email AS user_email, p.code AS plan_code, p.name AS plan_name,
                    p.price_cents, p.currency, p.billing_interval, s.status, s.stripe_subscription_id,
                    s.current_period_end, s.cancel_at_period_end, s.updated_at
             FROM subscriptions s
             INNER JOIN users u ON u.id = s.user_id
             INNER JOIN subscription_plans p ON p.id = s.plan_id
             ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
             ORDER BY s.updated_at DESC
             LIMIT 200`,
            params,
        );
    },

    // ── Plan catalog ──
    async countActiveSubscribersByPlan() {
        return queryRows<{ plan_id: string; cnt: number }>(
            `SELECT plan_id, COUNT(*) AS cnt FROM subscriptions
             WHERE status IN ('active', 'trialing')
               AND (current_period_end IS NULL OR current_period_end > UTC_TIMESTAMP(6))
             GROUP BY plan_id`,
        );
    },

    async listActiveSubscriberIdsForPlan(planId: string) {
        const rows = await queryRows<{ user_id: string }>(
            `SELECT DISTINCT user_id FROM subscriptions WHERE plan_id = ? AND status IN ('active', 'trialing')`,
            [planId],
        );
        return rows.map(r => r.user_id);
    },

    async insertPlan(input: {
        id: string;
        code: string;
        name: string;
        priceCents: number;
        currency: string;
        billingInterval: string;
        stripePriceId: string | null;
        deviceLimit: number;
        storageLimitMb: number;
        description: string;
        isPublic: boolean;
        sortOrder: number;
        badgeLabel: string | null;
        features: PlanFeatureInput[];
    }): Promise<void> {
        await withTransaction(async tx => {
            await tx.executeSql(
                `INSERT INTO subscription_plans
                 (id, name, code, price_cents, currency, billing_interval, stripe_price_id, device_limit,
                  storage_limit_mb, description, is_active, is_public, sort_order, badge_label, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                [
                    input.id,
                    input.name,
                    input.code,
                    input.priceCents,
                    input.currency,
                    input.billingInterval,
                    input.stripePriceId,
                    input.deviceLimit,
                    input.storageLimitMb,
                    input.description,
                    input.isPublic,
                    input.sortOrder,
                    input.badgeLabel,
                ],
            );
            for (const f of input.features) {
                await tx.executeSql(
                    `INSERT INTO plan_features
                     (id, plan_id, feature_key, is_enabled, limit_value, available_from, available_until, min_extension_version, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                    [randomUuid(), input.id, f.featureKey, f.enabled, f.limitValue, f.availableFrom, f.availableUntil, f.minVersion],
                );
            }
        });
    },

    async updatePlan(input: {
        id: string;
        name: string;
        priceCents: number;
        currency: string;
        billingInterval: string;
        stripePriceId: string | null;
        deviceLimit: number;
        storageLimitMb: number;
        description: string;
        isPublic: boolean;
        sortOrder: number;
        badgeLabel: string | null;
        features: PlanFeatureInput[];
    }): Promise<string[]> {
        return withTransaction(async tx => {
            await tx.executeSql(
                `UPDATE subscription_plans
                 SET name = ?, price_cents = ?, currency = ?, billing_interval = ?, stripe_price_id = ?,
                     device_limit = ?, storage_limit_mb = ?, description = ?, is_public = ?, sort_order = ?,
                     badge_label = ?, updated_at = UTC_TIMESTAMP(6)
                 WHERE id = ?`,
                [
                    input.name,
                    input.priceCents,
                    input.currency,
                    input.billingInterval,
                    input.stripePriceId,
                    input.deviceLimit,
                    input.storageLimitMb,
                    input.description,
                    input.isPublic,
                    input.sortOrder,
                    input.badgeLabel,
                    input.id,
                ],
            );
            for (const f of input.features) {
                await tx.executeSql(
                    `INSERT INTO plan_features
                     (id, plan_id, feature_key, is_enabled, limit_value, available_from, available_until, min_extension_version, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
                     ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled), limit_value = VALUES(limit_value),
                                             available_from = VALUES(available_from),
                                             available_until = VALUES(available_until),
                                             min_extension_version = VALUES(min_extension_version),
                                             updated_at = UTC_TIMESTAMP(6)`,
                    [randomUuid(), input.id, f.featureKey, f.enabled, f.limitValue, f.availableFrom, f.availableUntil, f.minVersion],
                );
            }
            const subscribers = await tx.queryRows<{ user_id: string }>(
                `SELECT DISTINCT user_id FROM subscriptions WHERE plan_id = ? AND status IN ('active', 'trialing')`,
                [input.id],
            );
            // Plan edits flow to current subscribers; admin per-user overrides stay untouched.
            for (const sub of subscribers) {
                for (const f of input.features) {
                    await tx.executeSql(
                        `UPDATE user_entitlements
                         SET is_enabled = ?, limit_value = ?, updated_at = UTC_TIMESTAMP(6)
                         WHERE user_id = ? AND feature_key = ? AND source != 'admin_override'`,
                        [f.enabled, f.limitValue, sub.user_id, f.featureKey],
                    );
                }
            }
            return subscribers.map(r => r.user_id);
        });
    },

    async setPlanActive(planId: string, isActive: boolean): Promise<void> {
        await executeSql(
            `UPDATE subscription_plans SET is_active = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [isActive, planId],
        );
    },
};
