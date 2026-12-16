import type { QueryExecutor } from "../db";

export const MIGRATION_0016_NAME = "0016_member_locations";

// Where members are now. Each lease renewal (about every two minutes while the
// extension or desktop app is open) records the device's address and its place
// (host geo headers, else the offline IP database in geoip.ts) on
// extension_devices, so the admin's member page can show a current location.
// Sign-ins and usage sessions gain the region (state or division) next to the
// country and city 0015 added.

async function hasColumn(db: QueryExecutor, table: string, column: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0016(db: QueryExecutor): Promise<void> {
    if (!(await hasColumn(db, "extension_devices", "last_ip"))) {
        await db.executeSql(
            `ALTER TABLE extension_devices
             ADD COLUMN last_ip VARCHAR(45) NULL AFTER last_seen_at,
             ADD COLUMN last_country CHAR(2) NULL AFTER last_ip,
             ADD COLUMN last_region VARCHAR(96) NULL AFTER last_country,
             ADD COLUMN last_city VARCHAR(96) NULL AFTER last_region,
             ADD COLUMN last_located_at DATETIME(6) NULL AFTER last_city`,
        );
    }
    if (!(await hasColumn(db, "login_history", "region"))) {
        await db.executeSql("ALTER TABLE login_history ADD COLUMN region VARCHAR(96) NULL AFTER country");
    }
    if (!(await hasColumn(db, "usage_sessions", "region"))) {
        await db.executeSql("ALTER TABLE usage_sessions ADD COLUMN region VARCHAR(96) NULL AFTER country");
    }
}

export async function down0016(db: QueryExecutor): Promise<void> {
    if (await hasColumn(db, "usage_sessions", "region")) {
        await db.executeSql("ALTER TABLE usage_sessions DROP COLUMN region");
    }
    if (await hasColumn(db, "login_history", "region")) {
        await db.executeSql("ALTER TABLE login_history DROP COLUMN region");
    }
    if (await hasColumn(db, "extension_devices", "last_ip")) {
        await db.executeSql(
            `ALTER TABLE extension_devices
             DROP COLUMN last_located_at, DROP COLUMN last_city, DROP COLUMN last_region,
             DROP COLUMN last_country, DROP COLUMN last_ip`,
        );
    }
}
