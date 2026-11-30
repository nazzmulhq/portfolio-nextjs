import type { QueryExecutor } from "../db";

export const MIGRATION_0002_NAME = "0002_plan_catalog_controls";

// MySQL 8 has no `ADD COLUMN IF NOT EXISTS` (MariaDB-only), so each column is
// checked against information_schema to keep the migration re-runnable.
const PLAN_COLUMNS: { name: string; ddl: string }[] = [
    { name: "is_public", ddl: "ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT TRUE AFTER is_active" },
    { name: "sort_order", ddl: "ADD COLUMN sort_order INT NOT NULL DEFAULT 0 AFTER is_public" },
    { name: "badge_label", ddl: "ADD COLUMN badge_label VARCHAR(40) NULL AFTER sort_order" },
];

async function columnExists(db: QueryExecutor, table: string, column: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0002(db: QueryExecutor): Promise<void> {
    for (const col of PLAN_COLUMNS) {
        if (!(await columnExists(db, "subscription_plans", col.name))) {
            await db.executeSql(`ALTER TABLE subscription_plans ${col.ddl}`);
        }
    }

    // Preserve the previous price-ascending display order for the seeded plans.
    await db.executeSql(
        `UPDATE subscription_plans
         SET sort_order = CASE code WHEN 'free' THEN 10 WHEN 'pro' THEN 20 WHEN 'enterprise' THEN 30 ELSE sort_order END,
             badge_label = CASE WHEN code = 'pro' AND badge_label IS NULL THEN 'Popular' ELSE badge_label END`,
    );
}

export async function down0002(db: QueryExecutor): Promise<void> {
    for (const col of [...PLAN_COLUMNS].reverse()) {
        if (await columnExists(db, "subscription_plans", col.name)) {
            await db.executeSql(`ALTER TABLE subscription_plans DROP COLUMN ${col.name}`);
        }
    }
}
