import type { QueryExecutor } from "../db";

export const MIGRATION_0004_NAME = "0004_plan_tools";

// Plans now list the extension's tools one by one (the lease carries the ids a
// member may open) instead of six broad feature flags. Frozen copy of the tool
// ids as of this migration: later catalog changes must not change what it does.
const CORE = [
    "connections",
    "table_viewer",
    "query_console",
    "query_builder",
    "saved_queries",
    "snippets",
    "import_export",
    "erd",
    "mcp",
];
const PRODUCTIVITY_AND_INSIGHTS = [
    "data_compare",
    "schema_compare",
    "pivot",
    "aggregation_builder",
    "code_gen",
    "migration_generator",
    "seed_data",
    "schema_search",
    "data_profile",
    "index_analysis",
    "database_health",
    "query_profiler",
    "server_monitor",
    "scheduled_jobs",
    "monitoring_history",
    "dashboards",
    "schema_docs",
    "user_privileges",
];
const AI = ["ai_sql", "ai_chat", "ai_advisor", "ai_data_quality", "ai_schema_docs"];
const TOOLS = [...CORE, ...PRODUCTIVITY_AND_INSIGHTS, ...AI, "ml_playground"];

// Old flag → the tools it stood for. voice_assistant, team_features and
// pets_companion gated nothing in the extension and are dropped.
const OLD_TO_TOOLS: Record<string, string[]> = {
    basic_tools: [...CORE, "ml_playground"],
    advanced_analysis: PRODUCTIVITY_AND_INSIGHTS,
    ai_generation: AI,
};

const inList = (n: number) => Array.from({ length: n }, () => "?").join(", ");

async function columnExists(db: QueryExecutor, table: string, column: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

async function tableExists(db: QueryExecutor, table: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [table],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

async function migratePlanFeatures(db: QueryExecutor): Promise<void> {
    for (const [oldKey, tools] of Object.entries(OLD_TO_TOOLS)) {
        for (const tool of tools) {
            // AI tools used to be metered on free plans; they now come with paid plans.
            const enabled = oldKey === "ai_generation" ? "(pf.is_enabled AND p.price_cents > 0)" : "pf.is_enabled";
            await db.executeSql(
                `INSERT INTO plan_features
                 (id, plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version, created_at, updated_at)
                 SELECT UUID(), pf.plan_id, ?, ${enabled}, pf.available_from, pf.available_until, pf.min_extension_version,
                        UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
                 FROM plan_features pf
                 INNER JOIN subscription_plans p ON p.id = pf.plan_id
                 WHERE pf.feature_key = ?
                 ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
                [tool, oldKey],
            );
        }
    }
    // Every plan gets a row per tool, so the admin feature matrix has a cell for each.
    for (const tool of TOOLS) {
        await db.executeSql(
            `INSERT INTO plan_features
             (id, plan_id, feature_key, is_enabled, available_from, available_until, min_extension_version, created_at, updated_at)
             SELECT UUID(), p.id, ?, FALSE, NULL, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
             FROM subscription_plans p
             ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
            [tool],
        );
    }
    await db.executeSql(`DELETE FROM plan_features WHERE feature_key NOT IN (${inList(TOOLS.length)})`, TOOLS);
}

async function migrateUserEntitlements(db: QueryExecutor): Promise<void> {
    // Per-user admin overrides carry over to the tools their flag stood for.
    for (const [oldKey, tools] of Object.entries(OLD_TO_TOOLS)) {
        for (const tool of tools) {
            await db.executeSql(
                `INSERT INTO user_entitlements (id, user_id, feature_key, is_enabled, source, expires_at, updated_at)
                 SELECT UUID(), ue.user_id, ?, ue.is_enabled, 'admin_override', ue.expires_at, UTC_TIMESTAMP(6)
                 FROM user_entitlements ue
                 WHERE ue.feature_key = ? AND ue.source = 'admin_override'
                 ON DUPLICATE KEY UPDATE updated_at = user_entitlements.updated_at`,
                [tool, oldKey],
            );
        }
    }
    // Everyone else gets their current plan's tools.
    await db.executeSql(
        `INSERT INTO user_entitlements (id, user_id, feature_key, is_enabled, source, expires_at, updated_at)
         SELECT UUID(), s.user_id, pf.feature_key, pf.is_enabled,
                IF(s.status = 'trialing', 'trial', 'plan'), NULL, UTC_TIMESTAMP(6)
         FROM subscriptions s
         INNER JOIN plan_features pf ON pf.plan_id = s.plan_id
         WHERE s.status IN ('active', 'trialing')
         ON DUPLICATE KEY UPDATE
           is_enabled = IF(user_entitlements.source = 'admin_override', user_entitlements.is_enabled, VALUES(is_enabled)),
           updated_at = UTC_TIMESTAMP(6)`,
    );
    await db.executeSql(`DELETE FROM user_entitlements WHERE feature_key NOT IN (${inList(TOOLS.length)})`, TOOLS);
}

async function migrateRestrictions(db: QueryExecutor): Promise<void> {
    const rows = await db.queryRows<{ id: string; restricted_features_json: string | string[] | null }>(
        `SELECT id, restricted_features_json FROM parental_control_policies`,
    );
    for (const row of rows) {
        let list: unknown = row.restricted_features_json;
        if (typeof list === "string") {
            try {
                list = JSON.parse(list);
            } catch {
                list = [];
            }
        }
        if (!Array.isArray(list)) list = [];
        const next = new Set<string>();
        for (const key of list as unknown[]) {
            if (typeof key !== "string") continue;
            if (OLD_TO_TOOLS[key]) OLD_TO_TOOLS[key].forEach(t => next.add(t));
            else if (TOOLS.includes(key)) next.add(key);
        }
        await db.executeSql(`UPDATE parental_control_policies SET restricted_features_json = ? WHERE id = ?`, [
            JSON.stringify([...next]),
            row.id,
        ]);
    }
}

export async function up0004(db: QueryExecutor): Promise<void> {
    await migratePlanFeatures(db);
    await migrateUserEntitlements(db);
    await migrateRestrictions(db);

    // Data nothing reads any more: daily usage counters and per-feature limits
    // (tools are not metered), plan storage quotas and the member file storage
    // page, the voice preferences page, and an app_defaults row no code read.
    if (await tableExists(db, "user_storage_files")) {
        await db.executeSql(
            `DELETE FROM storage_objects WHERE storage_key IN (SELECT storage_key FROM user_storage_files)`,
        );
        await db.executeSql(`DROP TABLE user_storage_files`);
    }
    await db.executeSql(`DROP TABLE IF EXISTS usage_metrics`);
    await db.executeSql(`DELETE FROM system_settings WHERE setting_key = 'app_defaults'`);
    const columns: [string, string][] = [
        ["plan_features", "limit_value"],
        ["user_entitlements", "limit_value"],
        ["subscription_plans", "storage_limit_mb"],
        ["user_preferences", "voice_json"],
    ];
    for (const [table, column] of columns) {
        if (await columnExists(db, table, column)) {
            await db.executeSql(`ALTER TABLE ${table} DROP COLUMN ${column}`);
        }
    }
}

/** Restores the dropped columns and tables (empty) so older code runs again; the old flags and data are not restored. */
export async function down0004(db: QueryExecutor): Promise<void> {
    const columns: [string, string, string][] = [
        ["plan_features", "limit_value", "ADD COLUMN limit_value INT NULL AFTER is_enabled"],
        ["user_entitlements", "limit_value", "ADD COLUMN limit_value INT NULL AFTER is_enabled"],
        ["subscription_plans", "storage_limit_mb", "ADD COLUMN storage_limit_mb INT NOT NULL DEFAULT 100 AFTER device_limit"],
        ["user_preferences", "voice_json", "ADD COLUMN voice_json JSON NULL AFTER notifications_json"],
    ];
    for (const [table, column, ddl] of columns) {
        if (!(await columnExists(db, table, column))) {
            await db.executeSql(`ALTER TABLE ${table} ${ddl}`);
        }
    }
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS usage_metrics (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            feature_key VARCHAR(64) NOT NULL,
            period_date DATE NOT NULL,
            request_count INT NOT NULL DEFAULT 0,
            tokens_used INT NOT NULL DEFAULT 0,
            updated_at DATETIME(6) NOT NULL,
            UNIQUE KEY uq_usage_user_feat_date (user_id, feature_key, period_date),
            CONSTRAINT fk_um_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS user_storage_files (
            id CHAR(36) PRIMARY KEY,
            user_id CHAR(36) NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            storage_key VARCHAR(128) NOT NULL UNIQUE,
            mime_type VARCHAR(128) NOT NULL,
            size_bytes BIGINT NOT NULL,
            sha256_checksum CHAR(64) NOT NULL,
            created_at DATETIME(6) NOT NULL,
            deleted_at DATETIME(6) NULL,
            KEY idx_usf_user_del (user_id, deleted_at),
            CONSTRAINT fk_usf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
}
