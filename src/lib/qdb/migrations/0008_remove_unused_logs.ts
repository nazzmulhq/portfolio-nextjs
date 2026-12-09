import type { QueryExecutor } from "../db";

export const MIGRATION_0008_NAME = "0008_remove_unused_logs";

// The admin console's Overview, Audit log, Sign-in history and Security events
// pages are gone, and they were the only readers of these tables: every
// sign-in, admin action and refused request was written and never shown. The
// two limit_value columns and the plans' storage_limit_mb were never read.
const TABLES = ["audit_logs", "login_history", "security_events"];

const COLUMNS: { table: string; column: string; ddl: string }[] = [
    { table: "subscription_plans", column: "storage_limit_mb", ddl: "storage_limit_mb INT NOT NULL DEFAULT 100 AFTER device_limit" },
    { table: "plan_features", column: "limit_value", ddl: "limit_value INT NULL AFTER is_enabled" },
    { table: "user_entitlements", column: "limit_value", ddl: "limit_value INT NULL AFTER is_enabled" },
];

async function columnExists(db: QueryExecutor, table: string, column: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0008(db: QueryExecutor): Promise<void> {
    for (const table of TABLES) {
        await db.executeSql(`DROP TABLE IF EXISTS ${table}`);
    }
    for (const { table, column } of COLUMNS) {
        if (await columnExists(db, table, column)) {
            await db.executeSql(`ALTER TABLE ${table} DROP COLUMN ${column}`);
        }
    }
    // The admin permission for those pages; role grants go with it (ON DELETE CASCADE).
    await db.executeSql(`DELETE FROM permissions WHERE code = 'admin.security.read'`);
}

/** Recreates the tables and columns empty (as they stood after 0007) so older code runs again; their data is not restored. */
export async function down0008(db: QueryExecutor): Promise<void> {
    const ddl = [
        `CREATE TABLE IF NOT EXISTS login_history (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NULL,
            email VARCHAR(255) NULL,
            provider VARCHAR(32) NOT NULL,
            surface VARCHAR(32) NOT NULL DEFAULT 'web',
            status VARCHAR(32) NOT NULL,
            ip_address VARCHAR(45) NULL,
            user_agent VARCHAR(512) NULL,
            created_at DATETIME(6) NOT NULL,
            KEY idx_lh_user_created (user_id, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS audit_logs (
            id CHAR(36) PRIMARY KEY,
            actor_user_id CHAR(36) NULL,
            target_user_id CHAR(36) NULL,
            action VARCHAR(128) NOT NULL,
            resource_type VARCHAR(64) NOT NULL,
            resource_id VARCHAR(64) NULL,
            details_json JSON NULL,
            ip_address VARCHAR(45) NULL,
            created_at DATETIME(6) NOT NULL,
            KEY idx_al_actor_created (actor_user_id, created_at),
            KEY idx_al_target_created (target_user_id, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS security_events (
            id CHAR(36) PRIMARY KEY,
            event_type VARCHAR(64) NOT NULL,
            severity VARCHAR(16) NOT NULL,
            user_id CHAR(36) NULL,
            ip_address VARCHAR(45) NULL,
            user_agent VARCHAR(512) NULL,
            request_path VARCHAR(255) NULL,
            metadata_json JSON NULL,
            created_at DATETIME(6) NOT NULL,
            KEY idx_se_type_created (event_type, created_at),
            KEY idx_se_ip_created (ip_address, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ];
    for (const statement of ddl) {
        await db.executeSql(statement);
    }
    for (const { table, column, ddl: columnDdl } of COLUMNS) {
        if (!(await columnExists(db, table, column))) {
            await db.executeSql(`ALTER TABLE ${table} ADD COLUMN ${columnDdl}`);
        }
    }
}
