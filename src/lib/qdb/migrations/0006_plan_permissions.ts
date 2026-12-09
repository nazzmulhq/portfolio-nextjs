import type { QueryExecutor } from "../db";

export const MIGRATION_0006_NAME = "0006_plan_permissions";

// Plans now also list what a member may do inside the tools (add, edit or
// delete rows, change schema, import, export, chart, download images, let AI
// agents write). Until now a plan's tools allowed all of that, so each
// permission starts on wherever the plan has a tool that offered it.
// Frozen copy as of this migration: later catalog changes must not change it.
const PERMISSION_PARENTS: Record<string, string[]> = {
    schema_create: ["connections"],
    schema_alter: ["connections"],
    schema_drop: ["connections"],
    data_insert: ["table_viewer", "query_console"],
    data_update: ["table_viewer", "query_console"],
    data_delete: ["table_viewer", "query_console"],
    data_import: ["import_export"],
    data_export: ["import_export", "table_viewer", "query_console"],
    visualization: ["table_viewer", "query_console", "query_builder"],
    export_image: ["erd", "dashboards", "ml_playground", "table_viewer", "query_console"],
    mcp_write: ["mcp"],
};
const PERMISSIONS = Object.keys(PERMISSION_PARENTS);

const inList = (n: number) => Array.from({ length: n }, () => "?").join(", ");

export async function up0006(db: QueryExecutor): Promise<void> {
    // Admin-created plan features (perks such as "Priority support", or a
    // tool id prepared before an extension release). Their plan_features keys
    // carry a `custom_` prefix so they can never take a tool's id.
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS custom_features (
            id CHAR(36) PRIMARY KEY,
            feature_key VARCHAR(64) NOT NULL UNIQUE,
            name VARCHAR(80) NOT NULL,
            description VARCHAR(300) NULL,
            created_at DATETIME(6) NOT NULL,
            updated_at DATETIME(6) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );

    for (const [permission, parents] of Object.entries(PERMISSION_PARENTS)) {
        await db.executeSql(
            `INSERT INTO plan_features
             (id, plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version, created_at, updated_at)
             SELECT UUID(), p.id, ?,
                    EXISTS (SELECT 1 FROM plan_features pf
                            WHERE pf.plan_id = p.id AND pf.is_enabled AND pf.feature_key IN (${inList(parents.length)})),
                    NULL, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
             FROM subscription_plans p
             ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
            [permission, ...parents],
        );
    }

    // Current members get their plan's permissions now, not at the next plan edit.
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

/** Removes the permission and custom-feature rows; plans go back to tools only (which allowed everything). */
export async function down0006(db: QueryExecutor): Promise<void> {
    for (const table of ["plan_features", "user_entitlements"]) {
        await db.executeSql(
            `DELETE FROM ${table} WHERE feature_key IN (${inList(PERMISSIONS.length)}) OR feature_key LIKE 'custom\\_%'`,
            PERMISSIONS,
        );
    }
    await db.executeSql(`DROP TABLE IF EXISTS custom_features`);
}
