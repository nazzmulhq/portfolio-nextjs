import type { QueryExecutor } from "../db";

export const MIGRATION_0015_NAME = "0015_usage_analytics";

// Feature usage for the admin console. The extension and desktop app send, per
// app run (`usage_sessions`), which tool views a member had in front of them
// and for how long, in order, and which plan actions and commands they ran
// (`usage_events`): ids and times only, never SQL, names, connection details
// or data. Country and city come from the hosting platform's geolocation
// headers, for sessions and now for sign-ins too (login_history). Rows older
// than USAGE_RETENTION_DAYS are deleted by usageService. Constraint names are
// unique per database (fk_ue_user is user_entitlements'), hence the long ones.
export async function up0015(db: QueryExecutor): Promise<void> {
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS usage_sessions (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            device_id CHAR(36) NULL,
            client_session VARCHAR(40) NOT NULL,
            client VARCHAR(16) NOT NULL,
            app_version VARCHAR(32) NULL,
            os VARCHAR(32) NULL,
            country CHAR(2) NULL,
            city VARCHAR(96) NULL,
            started_at DATETIME(3) NOT NULL,
            last_event_at DATETIME(3) NOT NULL,
            active_ms BIGINT NOT NULL DEFAULT 0,
            event_count INT NOT NULL DEFAULT 0,
            UNIQUE KEY uq_us_user_client_session (user_id, client_session),
            KEY idx_us_user_started (user_id, started_at),
            KEY idx_us_started (started_at),
            CONSTRAINT fk_usage_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS usage_events (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            session_id CHAR(36) NOT NULL,
            user_id CHAR(36) NOT NULL,
            seq INT NOT NULL,
            kind VARCHAR(16) NOT NULL,
            feature VARCHAR(64) NOT NULL,
            at DATETIME(3) NOT NULL,
            duration_ms INT NULL,
            UNIQUE KEY uq_ue_session_seq (session_id, seq),
            KEY idx_ue_user_at (user_id, at),
            KEY idx_ue_kind_feature_at (kind, feature, at),
            KEY idx_ue_at (at),
            CONSTRAINT fk_usage_events_session FOREIGN KEY (session_id) REFERENCES usage_sessions(id) ON DELETE CASCADE,
            CONSTRAINT fk_usage_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'login_history' AND COLUMN_NAME = 'country'`,
    );
    if (Number(rows[0]?.cnt ?? 0) === 0) {
        await db.executeSql(
            `ALTER TABLE login_history
             ADD COLUMN country CHAR(2) NULL AFTER user_agent,
             ADD COLUMN city VARCHAR(96) NULL AFTER country`,
        );
    }
}

export async function down0015(db: QueryExecutor): Promise<void> {
    await db.executeSql("DROP TABLE IF EXISTS usage_events");
    await db.executeSql("DROP TABLE IF EXISTS usage_sessions");
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'login_history' AND COLUMN_NAME = 'country'`,
    );
    if (Number(rows[0]?.cnt ?? 0) > 0) {
        await db.executeSql("ALTER TABLE login_history DROP COLUMN city, DROP COLUMN country");
    }
}
