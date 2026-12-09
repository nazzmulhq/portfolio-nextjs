import type { QueryExecutor } from "../db";

export const MIGRATION_0009_NAME = "0009_user_photos";

// A profile photo a member uploads on the Profile page. It wins over the
// Google or GitHub picture in users.avatar_url; removing it brings that back.
export async function up0009(db: QueryExecutor): Promise<void> {
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS user_photos (
            user_id CHAR(36) PRIMARY KEY,
            content_type VARCHAR(32) NOT NULL,
            data MEDIUMBLOB NOT NULL,
            updated_at DATETIME(6) NOT NULL,
            CONSTRAINT fk_photo_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
}

export async function down0009(db: QueryExecutor): Promise<void> {
    await db.executeSql("DROP TABLE IF EXISTS user_photos");
}
