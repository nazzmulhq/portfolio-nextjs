import type { QueryExecutor } from "../db";

export const MIGRATION_0003_NAME = "0003_plan_feature_gates";

// Optional per-feature gates on a plan: a time window and a minimum extension
// version. All NULL means "no gate", so existing plans behave exactly as before.
const COLUMNS: { name: string; ddl: string }[] = [
    {
        name: "available_from",
        ddl: "ADD COLUMN available_from DATETIME(6) NULL AFTER limit_value",
    },
    {
        name: "available_until",
        ddl: "ADD COLUMN available_until DATETIME(6) NULL AFTER available_from",
    },
    {
        name: "min_extension_version",
        ddl: "ADD COLUMN min_extension_version VARCHAR(32) NULL AFTER available_until",
    },
];

async function columnExists(
    db: QueryExecutor,
    table: string,
    column: string,
): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0003(db: QueryExecutor): Promise<void> {
    for (const col of COLUMNS) {
        if (!(await columnExists(db, "plan_features", col.name))) {
            await db.executeSql(`ALTER TABLE plan_features ${col.ddl}`);
        }
    }
}

export async function down0003(db: QueryExecutor): Promise<void> {
    for (const col of [...COLUMNS].reverse()) {
        if (await columnExists(db, "plan_features", col.name)) {
            await db.executeSql(
                `ALTER TABLE plan_features DROP COLUMN ${col.name}`,
            );
        }
    }
}
