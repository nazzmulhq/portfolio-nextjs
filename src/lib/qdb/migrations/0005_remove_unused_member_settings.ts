import type { QueryExecutor } from "../db";

export const MIGRATION_0005_NAME = "0005_remove_unused_member_settings";

// The member portal's Trusted contacts, Feature restrictions, Preferences
// (General, Appearance, Notifications, AI personalization, Keyboard, Companion),
// Archived chats and Privacy & export pages are gone. Nothing else read these
// tables: the extension fetched the preferences but never applied them, and the
// account server keeps no AI conversations (the extension's are local). The
// data export bundles were the last thing kept in storage_objects.
const TABLES = [
    "parental_control_policies",
    "trusted_contacts",
    "user_preferences",
    "notification_logs",
    "ai_conversations",
    "data_privacy_controls",
    "data_export_jobs",
    "storage_objects",
];

export async function up0005(db: QueryExecutor): Promise<void> {
    for (const table of TABLES) {
        await db.executeSql(`DROP TABLE IF EXISTS ${table}`);
    }
    // The admin permission for auditing those pages; role grants go with it (ON DELETE CASCADE).
    await db.executeSql(`DELETE FROM permissions WHERE code = 'admin.privacy.audit'`);
}

/** Recreates the tables empty (as they stood after 0004) so older code runs again; their data is not restored. */
export async function down0005(db: QueryExecutor): Promise<void> {
    const ddl = [
        `CREATE TABLE IF NOT EXISTS parental_control_policies (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL UNIQUE,
            guardian_user_id CHAR(36) NULL,
            is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
            restricted_features_json JSON NOT NULL,
            daily_usage_limit_minutes INT NULL,
            content_filter_level VARCHAR(32) NOT NULL DEFAULT 'moderate',
            updated_at DATETIME(6) NOT NULL,
            CONSTRAINT fk_pcp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS trusted_contacts (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            contact_name VARCHAR(255) NOT NULL,
            contact_email VARCHAR(255) NOT NULL,
            relationship VARCHAR(64) NOT NULL,
            status VARCHAR(32) NOT NULL DEFAULT 'pending',
            verification_token_hash CHAR(64) NULL,
            created_at DATETIME(6) NOT NULL,
            verified_at DATETIME(6) NULL,
            KEY idx_tc_user (user_id),
            CONSTRAINT fk_tc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS user_preferences (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL UNIQUE,
            general_json JSON NOT NULL,
            appearance_json JSON NOT NULL,
            notifications_json JSON NOT NULL,
            personalization_json JSON NOT NULL,
            pets_json JSON NOT NULL,
            keyboard_json JSON NOT NULL,
            updated_at DATETIME(6) NOT NULL,
            CONSTRAINT fk_up_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS notification_logs (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            channel VARCHAR(32) NOT NULL,
            category VARCHAR(64) NOT NULL,
            subject VARCHAR(255) NOT NULL,
            status VARCHAR(32) NOT NULL,
            created_at DATETIME(6) NOT NULL,
            KEY idx_nl_user_created (user_id, created_at),
            CONSTRAINT fk_nl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS ai_conversations (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            title VARCHAR(255) NOT NULL,
            summary_text TEXT NULL,
            is_archived BOOLEAN NOT NULL DEFAULT FALSE,
            archived_at DATETIME(6) NULL,
            deleted_at DATETIME(6) NULL,
            created_at DATETIME(6) NOT NULL,
            updated_at DATETIME(6) NOT NULL,
            KEY idx_ac_user_arch_upd (user_id, is_archived, updated_at),
            CONSTRAINT fk_ac_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS data_privacy_controls (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL UNIQUE,
            allow_telemetry BOOLEAN NOT NULL DEFAULT TRUE,
            allow_model_training BOOLEAN NOT NULL DEFAULT FALSE,
            chat_retention_days INT NOT NULL DEFAULT 90,
            updated_at DATETIME(6) NOT NULL,
            CONSTRAINT fk_dpc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS data_export_jobs (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            status VARCHAR(32) NOT NULL DEFAULT 'queued',
            download_key VARCHAR(128) NULL,
            expires_at DATETIME(6) NULL,
            created_at DATETIME(6) NOT NULL,
            KEY idx_dej_user (user_id),
            CONSTRAINT fk_dej_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
        `CREATE TABLE IF NOT EXISTS storage_objects (
            storage_key VARCHAR(128) PRIMARY KEY,
            content_blob LONGBLOB NOT NULL,
            created_at DATETIME(6) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ];
    for (const statement of ddl) {
        await db.executeSql(statement);
    }
}
