import { randomUuid } from "../crypto";
import { queryOne, queryRows, type QueryExecutor } from "../db";

export interface PlanRow {
    id: string;
    code: string;
    name: string;
    price_cents: number;
    currency: string;
    billing_interval: string;
    stripe_price_id: string | null;
    paddle_price_id: string | null;
    device_limit: number;
    description: string | null;
    is_active: number | boolean;
    is_public: number | boolean;
    sort_order: number;
    badge_label: string | null;
}

const PLAN_COLUMNS = `id, code, name, price_cents, currency, billing_interval, stripe_price_id, paddle_price_id, device_limit,
    description, is_active, is_public, sort_order, badge_label`;

export const entitlementRepository = {
    async listPlans(filter: { includeInactive?: boolean; publicOnly?: boolean } = {}) {
        const where: string[] = [];
        if (!filter.includeInactive) where.push("is_active = TRUE");
        if (filter.publicOnly) where.push("is_public = TRUE");
        return queryRows<PlanRow>(
            `SELECT ${PLAN_COLUMNS}
             FROM subscription_plans
             ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
             ORDER BY sort_order ASC, price_cents ASC, name ASC`,
        );
    },

    async listFeaturesForPlans(planIds: string[]) {
        if (planIds.length === 0) return [];
        const placeholders = planIds.map(() => "?").join(", ");
        return queryRows<{
            plan_id: string;
            feature_key: string;
            is_enabled: number | boolean;
            available_from: Date | string | null;
            available_until: Date | string | null;
            min_extension_version: string | null;
        }>(
            `SELECT plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version
             FROM plan_features WHERE plan_id IN (${placeholders})
             ORDER BY feature_key ASC`,
            planIds,
        );
    },

    async findActivePlanByCode(code: string, tx?: QueryExecutor): Promise<PlanRow | null> {
        const sql = `SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE code = ? AND is_active = TRUE`;
        if (tx) {
            const rows = await tx.queryRows<PlanRow>(sql, [code]);
            return rows[0] ?? null;
        }
        return queryOne<PlanRow>(sql, [code]);
    },

    /** The active plan a Paddle price sells (a Paddle sale or plan change names only the price). */
    async findActivePlanByPaddlePriceId(priceId: string, tx?: QueryExecutor): Promise<PlanRow | null> {
        const sql = `SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE paddle_price_id = ? AND is_active = TRUE LIMIT 1`;
        if (tx) {
            const rows = await tx.queryRows<PlanRow>(sql, [priceId]);
            return rows[0] ?? null;
        }
        return queryOne<PlanRow>(sql, [priceId]);
    },

    async findPlanById(planId: string): Promise<PlanRow | null> {
        return queryOne<PlanRow>(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE id = ?`, [planId]);
    },

    async findPlanByCode(code: string): Promise<PlanRow | null> {
        return queryOne<PlanRow>(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE code = ?`, [code]);
    },

    async findLatestUserSubscription(userId: string) {
        return queryOne<{
            sub_id: string;
            status: string;
            current_period_end: Date | string | null;
            cancel_at_period_end: number | boolean;
            trial_end: Date | string | null;
            plan_id: string;
            plan_code: string;
            plan_name: string;
            price_cents: number;
            currency: string;
            billing_interval: string;
            device_limit: number;
        }>(
            `SELECT s.id AS sub_id, s.status, s.current_period_end, s.cancel_at_period_end, s.trial_end,
                    p.id AS plan_id, p.code AS plan_code, p.name AS plan_name, p.price_cents, p.currency,
                    p.billing_interval, p.device_limit
             FROM subscriptions s
             INNER JOIN subscription_plans p ON p.id = s.plan_id
             WHERE s.user_id = ?
             ORDER BY
               FIELD(s.status, 'active', 'trialing', 'past_due', 'unpaid', 'canceled'),
               s.updated_at DESC
             LIMIT 1`,
            [userId],
        );
    },

    async hasActiveSubscription(userId: string, tx: QueryExecutor): Promise<boolean> {
        const rows = await tx.queryRows<{ id: string }>(
            `SELECT id FROM subscriptions
             WHERE user_id = ? AND status IN ('active', 'trialing')
               AND (current_period_end IS NULL OR current_period_end > UTC_TIMESTAMP(6))
             LIMIT 1`,
            [userId],
        );
        return rows.length > 0;
    },

    async cancelActiveSubscriptions(userId: string, tx: QueryExecutor): Promise<void> {
        await tx.executeSql(
            `UPDATE subscriptions SET status = 'canceled', updated_at = UTC_TIMESTAMP(6)
             WHERE user_id = ? AND status IN ('active', 'trialing')`,
            [userId],
        );
    },

    async insertSubscription(
        input: {
            id: string;
            userId: string;
            planId: string;
            stripeCustomerId: string | null;
            stripeSubscriptionId: string | null;
            status: string;
            periodEndDays?: number;
            periodEndDate?: Date | null;
            trialEndDate?: Date | null;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        const periodEndExpr = input.periodEndDate ? `?` : `DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? DAY)`;
        const params: unknown[] = [
            input.id,
            input.userId,
            input.planId,
            input.stripeCustomerId,
            input.stripeSubscriptionId,
            input.status,
            input.periodEndDate ?? input.periodEndDays ?? 30,
            input.trialEndDate ?? null,
        ];
        await tx.executeSql(
            `INSERT INTO subscriptions
             (id, user_id, plan_id, stripe_customer_id, stripe_subscription_id, status, current_period_start, current_period_end, cancel_at_period_end, trial_end, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), ${periodEndExpr}, FALSE, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            params,
        );
    },

    async listPlanFeatures(planId: string, tx: QueryExecutor) {
        return tx.queryRows<{
            feature_key: string;
            is_enabled: number | boolean;
        }>(`SELECT feature_key, is_enabled FROM plan_features WHERE plan_id = ?`, [planId]);
    },

    async upsertUserEntitlement(
        input: {
            userId: string;
            featureKey: string;
            isEnabled: boolean;
            source: "plan" | "trial" | "admin_override";
            expiresAt: Date | null;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        const existing = await tx.queryRows<{ id: string; source: string }>(
            `SELECT id, source FROM user_entitlements WHERE user_id = ? AND feature_key = ?`,
            [input.userId, input.featureKey],
        );
        if (existing.length > 0 && existing[0].source === "admin_override" && input.source !== "admin_override") {
            return;
        }
        await tx.executeSql(
            `INSERT INTO user_entitlements
             (id, user_id, feature_key, is_enabled, source, expires_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE
               is_enabled = VALUES(is_enabled),
               source = VALUES(source),
               expires_at = VALUES(expires_at),
               updated_at = UTC_TIMESTAMP(6)`,
            [
                randomUuid(),
                input.userId,
                input.featureKey,
                input.isEnabled,
                input.source,
                input.expiresAt,
            ],
        );
    },

    async listUserEntitlements(userId: string) {
        return queryRows<{
            feature_key: string;
            is_enabled: number | boolean;
            source: string;
            expires_at: Date | string | null;
        }>(
            `SELECT feature_key, is_enabled, source, expires_at
             FROM user_entitlements WHERE user_id = ?`,
            [userId],
        );
    },

    async listActiveDeviceIds(userId: string) {
        return queryRows<{ id: string; is_active: number | boolean }>(
            `SELECT id, is_active FROM extension_devices WHERE user_id = ? AND is_active = TRUE`,
            [userId],
        );
    },

    async hasUsedTrialOrPaid(userId: string, tx?: QueryExecutor): Promise<boolean> {
        const sql = `SELECT s.id
                     FROM subscriptions s
                     INNER JOIN subscription_plans p ON p.id = s.plan_id
                     WHERE s.user_id = ?
                       AND (s.trial_end IS NOT NULL OR s.status = 'trialing' OR p.price_cents > 0)
                     LIMIT 1`;
        if (tx) {
            const rows = await tx.queryRows<{ id: string }>(sql, [userId]);
            return rows.length > 0;
        }
        const row = await queryOne<{ id: string }>(sql, [userId]);
        return Boolean(row);
    },
};
