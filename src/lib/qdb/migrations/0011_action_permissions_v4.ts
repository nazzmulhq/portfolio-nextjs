import type { QueryExecutor } from "../db";

export const MIGRATION_0011_NAME = "0011_action_permissions_v4";

// The lease's fv 4 permissions: the table grid's clone, paste, filter and copy,
// Table Manager's create script, saved queries (save, edit, delete) and
// dashboards (create, edit, delete). Until now every plan with the tool could
// do all of these, so they start on everywhere; an admin turns them off per
// plan. Clone and paste still need "Add rows" to save. Leases list them with
// `fv: 4`; an extension talking to an older server keeps allowing them.
const PERMISSIONS = [
    "data_clone",
    "data_paste",
    "data_filter",
    "data_copy",
    "schema_script",
    "query_save",
    "query_edit",
    "query_delete",
    "dashboard_create",
    "dashboard_edit",
    "dashboard_delete",
];

const inList = (n: number) => Array.from({ length: n }, () => "?").join(", ");

export async function up0011(db: QueryExecutor): Promise<void> {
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

    // Current members get them now, not at the next plan edit.
    await db.executeSql(
        `INSERT INTO user_entitlements (id, user_id, feature_key, is_enabled, source, expires_at, updated_at)
         SELECT UUID(), s.user_id, pf.feature_key, pf.is_enabled,
                IF(s.status = 'trialing', 'trial', 'plan'), NULL, UTC_TIMESTAMP(6)
         FROM subscriptions s
         INNER JOIN plan_features pf ON pf.plan_id = s.plan_id
         WHERE s.status IN ('active', 'trialing') AND pf.feature_key IN (${inList(PERMISSIONS.length)})
         ON DUPLICATE KEY UPDATE
           is_enabled = IF(user_entitlements.source = 'admin_override', user_entitlements.is_enabled, VALUES(is_enabled)),
           updated_at = UTC_TIMESTAMP(6)`,
        PERMISSIONS,
    );
}

/** Removes the rows; an fv-3 lease never lists them, so the extension allows them again. */
export async function down0011(db: QueryExecutor): Promise<void> {
    for (const table of ["plan_features", "user_entitlements"]) {
        await db.executeSql(`DELETE FROM ${table} WHERE feature_key IN (${inList(PERMISSIONS.length)})`, PERMISSIONS);
    }
}
