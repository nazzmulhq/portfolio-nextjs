import type { QueryExecutor } from "../db";

export const MIGRATION_0014_NAME = "0014_refresh_token_recovery";

// A refresh whose answer never reached the editor (VS Code closed or the PC
// slept mid-request, the network dropped, the client timed out) used to look
// like a stolen token the next time the editor sent the token it still held,
// and revoked the whole session. rotateExtensionRefreshToken now lets the same
// device retry it: the tokens issued in the lost answers are marked
// `superseded_at` (and revoked) and a new one is issued. A superseded token
// that shows up later was never received by its owner, so it is treated as a
// replay and revokes the family. parent_token_id is indexed for that lookup.
export async function up0014(db: QueryExecutor): Promise<void> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'extension_refresh_tokens'
           AND COLUMN_NAME = 'superseded_at'`,
    );
    if (Number(rows[0]?.cnt ?? 0) === 0) {
        await db.executeSql(
            `ALTER TABLE extension_refresh_tokens
             ADD COLUMN superseded_at DATETIME(6) NULL AFTER revoked_at,
             ADD KEY idx_ert_parent (parent_token_id)`,
        );
    }
}

export async function down0014(db: QueryExecutor): Promise<void> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'extension_refresh_tokens'
           AND COLUMN_NAME = 'superseded_at'`,
    );
    if (Number(rows[0]?.cnt ?? 0) > 0) {
        await db.executeSql(
            "ALTER TABLE extension_refresh_tokens DROP KEY idx_ert_parent, DROP COLUMN superseded_at",
        );
    }
}
