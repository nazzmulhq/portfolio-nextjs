import type { QueryExecutor } from "../db";

export const MIGRATION_0017_NAME = "0017_device_uninstalls";

// When a member uninstalls the VS Code extension, its uninstall hook tells the
// server (POST /api/quickdb/extension/uninstalled), which signs the device out
// and records when. Cleared again if the same device signs in later; the audit
// log keeps every uninstall.

async function hasColumn(db: QueryExecutor, table: string, column: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0017(db: QueryExecutor): Promise<void> {
    if (!(await hasColumn(db, "extension_devices", "uninstalled_at"))) {
        await db.executeSql(
            "ALTER TABLE extension_devices ADD COLUMN uninstalled_at DATETIME(6) NULL AFTER revoked_at",
        );
    }
}

export async function down0017(db: QueryExecutor): Promise<void> {
    if (await hasColumn(db, "extension_devices", "uninstalled_at")) {
        await db.executeSql("ALTER TABLE extension_devices DROP COLUMN uninstalled_at");
    }
}
