import type { QueryExecutor } from "../db";

export const MIGRATION_0007_NAME = "0007_session_kill_permission";

// "Stop sessions" (session_kill): ending another session or its running
// query from Server Monitor, SQL (KILL, pg_terminate_backend…) or an AI
// agent. Until now any plan with one of those tools could do it, so it
// starts on wherever the plan has one of them. Leases say they list it with
// `fv: 3`; an extension talking to an older server keeps allowing it.
const PERMISSION = "session_kill";
const PARENTS = ["server_monitor", "query_console", "mcp"];

const inList = (n: number) => Array.from({ length: n }, () => "?").join(", ");

export async function up0007(db: QueryExecutor): Promise<void> {
    await db.executeSql(
        `INSERT INTO plan_features
         (id, plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version, created_at, updated_at)
         SELECT UUID(), p.id, ?,
                EXISTS (SELECT 1 FROM plan_features pf
                        WHERE pf.plan_id = p.id AND pf.is_enabled AND pf.feature_key IN (${inList(PARENTS.length)})),
                NULL, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
         FROM subscription_plans p
         ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
        [PERMISSION, ...PARENTS],
    );

    // Current members get it now, not at the next plan edit.
    await db.executeSql(
        `INSERT INTO user_entitlements (id, user_id, feature_key, is_enabled, source, expires_at, updated_at)
         SELECT UUID(), s.user_id, pf.feature_key, pf.is_enabled,
                IF(s.status = 'trialing', 'trial', 'plan'), NULL, UTC_TIMESTAMP(6)
         FROM subscriptions s
         INNER JOIN plan_features pf ON pf.plan_id = s.plan_id
         WHERE s.status IN ('active', 'trialing') AND pf.feature_key = ?
         ON DUPLICATE KEY UPDATE
           is_enabled = IF(user_entitlements.source = 'admin_override', user_entitlements.is_enabled, VALUES(is_enabled)),
           updated_at = UTC_TIMESTAMP(6)`,
        [PERMISSION],
    );
}

/** Removes the rows; an fv-2 lease never lists it, so the extension allows it again. */
export async function down0007(db: QueryExecutor): Promise<void> {
    for (const table of ["plan_features", "user_entitlements"]) {
        await db.executeSql(`DELETE FROM ${table} WHERE feature_key = ?`, [PERMISSION]);
    }
}
