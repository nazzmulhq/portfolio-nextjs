import { PLAN_CATALOG, RBAC_PERMISSIONS, RBAC_ROLES } from "./catalog";
import { getQdbConfig } from "./config";
import { randomUuid } from "./crypto";
import { type QueryExecutor, executeSql, queryOne, withTransaction } from "./db";
import { qdbLogger } from "./logger";

export async function seedCatalogAndRbac(): Promise<void> {
    const cfg = getQdbConfig();

    await withTransaction(async tx => {
        await seedPlans(tx, cfg);

        const permIds = new Map<string, string>();
        for (const perm of RBAC_PERMISSIONS) {
            const existing = await tx.queryRows<{ id: string }>(
                `SELECT id FROM permissions WHERE code = ?`,
                [perm.code],
            );
            const permId = existing[0]?.id || randomUuid();
            if (existing.length === 0) {
                await tx.executeSql(
                    `INSERT INTO permissions (id, code, description, created_at)
                     VALUES (?, ?, ?, UTC_TIMESTAMP(6))`,
                    [permId, perm.code, perm.description],
                );
            }
            permIds.set(perm.code, permId);
        }

        for (const role of RBAC_ROLES) {
            const existing = await tx.queryRows<{ id: string }>(
                `SELECT id FROM roles WHERE code = ?`,
                [role.code],
            );
            const roleId = existing[0]?.id || randomUuid();
            if (existing.length === 0) {
                await tx.executeSql(
                    `INSERT INTO roles (id, code, name, created_at)
                     VALUES (?, ?, ?, UTC_TIMESTAMP(6))`,
                    [roleId, role.code, role.name],
                );
            }
            for (const permCode of role.permissions) {
                const permId = permIds.get(permCode);
                if (!permId) continue;
                await tx.executeSql(
                    `INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`,
                    [roleId, permId],
                );
            }
        }
    });

    qdbLogger.info("catalog_rbac_seeded");
}

/**
 * The catalog's plans go in once, into an empty catalog (a new install). After
 * that plans belong to the admin: this runs on every server start, and a
 * catalog plan the admin deleted must stay deleted. Plans that exist still
 * get the catalog's missing feature rows and the env Stripe price.
 */
export async function seedPlans(
    tx: QueryExecutor,
    cfg: { stripePricePro?: string | null; stripePriceEnterprise?: string | null },
): Promise<void> {
    const count = await tx.queryRows<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM subscription_plans`);
    const newInstall = Number(count[0]?.cnt ?? 0) === 0;

    for (const plan of PLAN_CATALOG) {
        const stripePriceId =
            plan.code === "pro"
                ? cfg.stripePricePro || null
                : plan.code === "enterprise"
                  ? cfg.stripePriceEnterprise || null
                  : null;

        const existing = await tx.queryRows<{ id: string }>(
            `SELECT id FROM subscription_plans WHERE code = ?`,
            [plan.code],
        );
        if (existing.length === 0 && !newInstall) continue;
        const planId = existing[0]?.id || randomUuid();

        if (existing.length === 0) {
            await tx.executeSql(
                `INSERT INTO subscription_plans
                 (id, name, code, price_cents, currency, billing_interval, stripe_price_id, device_limit,
                  description, is_active, is_public, sort_order, badge_label, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                [
                    planId,
                    plan.name,
                    plan.code,
                    plan.priceCents,
                    plan.currency,
                    plan.billingInterval,
                    stripePriceId,
                    plan.deviceLimit,
                    plan.description,
                    plan.sortOrder,
                    plan.badgeLabel,
                ],
            );
        } else if (stripePriceId) {
            // Plans are admin-managed once created: the catalog only seeds them.
            // The env Stripe price fills in only where none was configured.
            await tx.executeSql(
                `UPDATE subscription_plans SET stripe_price_id = ?, updated_at = UTC_TIMESTAMP(6)
                 WHERE id = ? AND stripe_price_id IS NULL`,
                [stripePriceId, planId],
            );
        }

        for (const [featureKey, enabled] of Object.entries(plan.features)) {
            const featRows = await tx.queryRows<{ id: string }>(
                `SELECT id FROM plan_features WHERE plan_id = ? AND feature_key = ?`,
                [planId, featureKey],
            );
            if (featRows.length === 0) {
                await tx.executeSql(
                    `INSERT INTO plan_features (id, plan_id, feature_key, is_enabled, created_at, updated_at)
                     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                    [randomUuid(), planId, featureKey, enabled],
                );
            }
        }
    }
}

export async function promoteUserToAdmin(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const user = await queryOne<{ id: string }>(`SELECT id FROM users WHERE email = ?`, [
        normalized,
    ]);
    if (!user) {
        throw new Error(`No user found with email ${normalized}. Sign in once first.`);
    }
    const adminRole = await queryOne<{ id: string }>(
        `SELECT id FROM roles WHERE code = 'super_admin'`,
    );
    if (!adminRole) {
        throw new Error("super_admin role missing. Run seed first.");
    }
    await executeSql(
        `INSERT IGNORE INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
        [user.id, adminRole.id],
    );
    qdbLogger.info("user_promoted_admin", { userId: user.id });
}
