import type { QueryExecutor } from "../db";

export const MIGRATION_0010_NAME = "0010_restore_activity_logs";

// Audit log, Sign-in history and Security events are back as admin pages
// (left sidebar), so the three tables 0008 dropped are recreated, empty, and
// the `admin.security.read` permission that guards those pages is re-granted
// to the same roles that had it before.
const PERMISSION = {
    code: "admin.security.read",
    description: "View audit logs, sign-in history and security events",
};
const ROLES = ["super_admin", "admin", "support"];

const DDL = [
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
        KEY idx_lh_user_created (user_id, created_at),
        KEY idx_lh_created (created_at)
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
        KEY idx_al_target_created (target_user_id, created_at),
        KEY idx_al_created (created_at)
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
        KEY idx_se_ip_created (ip_address, created_at),
        KEY idx_se_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

export async function up0010(db: QueryExecutor): Promise<void> {
    for (const statement of DDL) {
        await db.executeSql(statement);
    }
    await db.executeSql(
        `INSERT INTO permissions (id, code, description, created_at)
         SELECT UUID(), ?, ?, UTC_TIMESTAMP(6)
         WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE code = ?)`,
        [PERMISSION.code, PERMISSION.description, PERMISSION.code],
    );
    for (const role of ROLES) {
        await db.executeSql(
            `INSERT IGNORE INTO role_permissions (role_id, permission_id)
             SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = ? AND p.code = ?`,
            [role, PERMISSION.code],
        );
    }
}

/** Drops the tables again (their rows go with them) and the permission, as 0008 left it. */
export async function down0010(db: QueryExecutor): Promise<void> {
    for (const table of ["audit_logs", "login_history", "security_events"]) {
        await db.executeSql(`DROP TABLE IF EXISTS ${table}`);
    }
    await db.executeSql(`DELETE FROM permissions WHERE code = ?`, [PERMISSION.code]);
}
