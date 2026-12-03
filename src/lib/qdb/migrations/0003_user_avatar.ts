import type { QueryExecutor } from "../db";

export const MIGRATION_0003_NAME = "0003_user_avatar";

async function columnExists(db: QueryExecutor): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'avatar_url'`,
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0003(db: QueryExecutor): Promise<void> {
    if (!(await columnExists(db))) {
        await db.executeSql("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(2048) NULL AFTER name");
    }
}

export async function down0003(db: QueryExecutor): Promise<void> {
    if (await columnExists(db)) {
        await db.executeSql("ALTER TABLE users DROP COLUMN avatar_url");
    }
}
