import type { QueryExecutor } from "../db";

export const MIGRATION_0012_NAME = "0012_action_permissions_v5";

// The lease's fv 5 permissions: connections, saved charts, ER diagrams,
// scheduled jobs and Monitoring History. Until now every plan with the tool
// could do all of these, so they start on everywhere; an admin turns them off
// per plan. Leases list them with `fv: 5`; an extension talking to an older
// server keeps allowing them.
const PERMISSIONS = [
    "connection_create",
    "connection_edit",
    "connection_delete",
    "job_create",
    "job_edit",
    "job_delete",
    "job_run",
    "monitor_edit",
    "monitor_delete",
    "chart_save",
    "chart_delete",
    "diagram_save",
    "diagram_edit",
    "diagram_delete",
];

// Users, roles and privileges used to come under "Change table structure"
// (schema_alter), so each plan starts them where its schema_alter is, and an
// older extension decides them by schema_alter too.
const FROM_SCHEMA_ALTER = ["user_manage", "privilege_manage"];

const ALL = [...PERMISSIONS, ...FROM_SCHEMA_ALTER];

const inList = (n: number) => Array.from({ length: n }, () => "?").join(", ");

export async function up0012(db: QueryExecutor): Promise<void> {
    for (const permission of PERMISSIONS) {
        await db.executeSql(
            `INSERT INTO plan_features
             (id, plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version, created_at, updated_at)
             SELECT UUID(), p.id, ?, TRUE, NULL, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
             FROM subscription_plans p
             ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
            [permission],
        );
    }
    for (const permission of FROM_SCHEMA_ALTER) {
        await db.executeSql(
            `INSERT INTO plan_features
             (id, plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version, created_at, updated_at)
             SELECT UUID(), p.id, ?, COALESCE(sa.is_enabled, TRUE), NULL, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
             FROM subscription_plans p
             LEFT JOIN plan_features sa ON sa.plan_id = p.id AND sa.feature_key = 'schema_alter'
             ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
            [permission],
        );
    }

    // Current members get them now, not at the next plan edit.
    await db.executeSql(
        `INSERT INTO user_entitlements (id, user_id, feature_key, is_enabled, source, expires_at, updated_at)
         SELECT UUID(), s.user_id, pf.feature_key, pf.is_enabled,
                IF(s.status = 'trialing', 'trial', 'plan'), NULL, UTC_TIMESTAMP(6)
         FROM subscriptions s
         INNER JOIN plan_features pf ON pf.plan_id = s.plan_id
         WHERE s.status IN ('active', 'trialing') AND pf.feature_key IN (${inList(ALL.length)})
         ON DUPLICATE KEY UPDATE
           is_enabled = IF(user_entitlements.source = 'admin_override', user_entitlements.is_enabled, VALUES(is_enabled)),
           updated_at = UTC_TIMESTAMP(6)`,
        ALL,
    );
}

/** Removes the rows; an fv-4 lease never lists them, so the extension allows them again (users and privileges follow schema_alter). */
export async function down0012(db: QueryExecutor): Promise<void> {
    for (const table of ["plan_features", "user_entitlements"]) {
        await db.executeSql(`DELETE FROM ${table} WHERE feature_key IN (${inList(ALL.length)})`, ALL);
    }
}
