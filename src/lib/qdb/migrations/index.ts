import type { RowDataPacket } from "mysql2/promise";
import { getDbPool, queryRows, withTransaction, type QueryExecutor } from "../db";
import { qdbLogger } from "../logger";
import { down0001, MIGRATION_0001_NAME, up0001 } from "./0001_initial_platform_schema";
import { down0002, MIGRATION_0002_NAME, up0002 } from "./0002_plan_catalog_controls";
import { down0003, MIGRATION_0003_NAME, up0003 } from "./0003_plan_feature_gates";
import {
    down0004 as down0004PlanTools,
    MIGRATION_0004_NAME as MIGRATION_0004_PLAN_TOOLS_NAME,
    up0004 as up0004PlanTools,
} from "./0004_plan_tools";
import {
    down0004 as down0004UserAvatar,
    MIGRATION_0004_NAME as MIGRATION_0004_USER_AVATAR_NAME,
    up0004 as up0004UserAvatar,
} from "./0004_user_avatar";
import { down0005, MIGRATION_0005_NAME, up0005 } from "./0005_remove_unused_member_settings";
import { down0006, MIGRATION_0006_NAME, up0006 } from "./0006_plan_permissions";
import { down0007, MIGRATION_0007_NAME, up0007 } from "./0007_session_kill_permission";
import { down0008, MIGRATION_0008_NAME, up0008 } from "./0008_remove_unused_logs";
import { down0009, MIGRATION_0009_NAME, up0009 } from "./0009_user_photos";
import { down0010, MIGRATION_0010_NAME, up0010 } from "./0010_restore_activity_logs";
import { down0011, MIGRATION_0011_NAME, up0011 } from "./0011_action_permissions_v4";
import { down0012, MIGRATION_0012_NAME, up0012 } from "./0012_action_permissions_v5";
import { down0013, MIGRATION_0013_NAME, up0013 } from "./0013_paddle_billing";
import { down0014, MIGRATION_0014_NAME, up0014 } from "./0014_refresh_token_recovery";
import { down0015, MIGRATION_0015_NAME, up0015 } from "./0015_usage_analytics";
import { down0016, MIGRATION_0016_NAME, up0016 } from "./0016_member_locations";
import { down0017, MIGRATION_0017_NAME, up0017 } from "./0017_device_uninstalls";

export interface MigrationDef {
    name: string;
    up: (db: QueryExecutor) => Promise<void>;
    down?: (db: QueryExecutor) => Promise<void>;
}

export const MIGRATIONS: MigrationDef[] = [
    {
        name: MIGRATION_0001_NAME,
        up: up0001,
        down: down0001,
    },
    {
        name: MIGRATION_0002_NAME,
        up: up0002,
        down: down0002,
    },
    {
        name: MIGRATION_0003_NAME,
        up: up0003,
        down: down0003,
    },
    {
        name: MIGRATION_0004_PLAN_TOOLS_NAME,
        up: up0004PlanTools,
        down: down0004PlanTools,
    },
    {
        name: MIGRATION_0004_USER_AVATAR_NAME,
        up: up0004UserAvatar,
        down: down0004UserAvatar,
    },
    {
        name: MIGRATION_0005_NAME,
        up: up0005,
        down: down0005,
    },
    {
        name: MIGRATION_0006_NAME,
        up: up0006,
        down: down0006,
    },
    {
        name: MIGRATION_0007_NAME,
        up: up0007,
        down: down0007,
    },
    {
        name: MIGRATION_0008_NAME,
        up: up0008,
        down: down0008,
    },
    {
        name: MIGRATION_0009_NAME,
        up: up0009,
        down: down0009,
    },
    {
        name: MIGRATION_0010_NAME,
        up: up0010,
        down: down0010,
    },
    {
        name: MIGRATION_0011_NAME,
        up: up0011,
        down: down0011,
    },
    {
        name: MIGRATION_0012_NAME,
        up: up0012,
        down: down0012,
    },
    {
        name: MIGRATION_0013_NAME,
        up: up0013,
        down: down0013,
    },
    {
        name: MIGRATION_0014_NAME,
        up: up0014,
        down: down0014,
    },
    {
        name: MIGRATION_0015_NAME,
        up: up0015,
        down: down0015,
    },
    {
        name: MIGRATION_0016_NAME,
        up: up0016,
        down: down0016,
    },
    {
        name: MIGRATION_0017_NAME,
        up: up0017,
        down: down0017,
    },
];

const globalForMig = globalThis as unknown as {
    __qdbMigratedDone?: boolean;
    __qdbMigratingPromise?: Promise<void>;
};

async function ensureMigrationsTable(): Promise<void> {
    const pool = getDbPool();
    await pool.execute(
        `CREATE TABLE IF NOT EXISTS qdb_schema_migrations (
            name VARCHAR(255) PRIMARY KEY,
            applied_at DATETIME(6) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
}

export async function getMigrationStatus(): Promise<{
    applied: { name: string; applied_at: string }[];
    pending: string[];
}> {
    await ensureMigrationsTable();
    const rows = await queryRows<{ name: string; applied_at: Date | string }>(
        `SELECT name, applied_at FROM qdb_schema_migrations ORDER BY name ASC`,
    );
    const appliedSet = new Set(rows.map(r => r.name));
    const applied = rows.map(r => ({
        name: r.name,
        applied_at:
            r.applied_at instanceof Date ? r.applied_at.toISOString() : String(r.applied_at),
    }));
    const pending = MIGRATIONS.filter(m => !appliedSet.has(m.name)).map(m => m.name);
    return { applied, pending };
}

export async function runPendingMigrations(): Promise<string[]> {
    const pool = getDbPool();
    const lockConn = await pool.getConnection();
    const newlyApplied: string[] = [];

    try {
        const [lockRows] = await lockConn.query<RowDataPacket[]>(
            `SELECT GET_LOCK('qdb_schema_migrate_lock', 30) AS acquired`,
        );
        const acquired = Array.isArray(lockRows) && Number(lockRows[0]?.acquired) === 1;
        if (!acquired) {
            throw new Error("Could not acquire MySQL migration lock.");
        }

        await ensureMigrationsTable();
        const { pending } = await getMigrationStatus();

        for (const migration of MIGRATIONS) {
            if (!pending.includes(migration.name)) continue;
            await withTransaction(async tx => {
                await migration.up(tx);
                await tx.executeSql(
                    `INSERT INTO qdb_schema_migrations (name, applied_at) VALUES (?, UTC_TIMESTAMP(6))`,
                    [migration.name],
                );
            });
            newlyApplied.push(migration.name);
            qdbLogger.info("migration_applied", { name: migration.name });
        }

        globalForMig.__qdbMigratedDone = true;
        return newlyApplied;
    } finally {
        try {
            await lockConn.query(`SELECT RELEASE_LOCK('qdb_schema_migrate_lock')`);
        } catch {
            // Ignore release errors
        }
        lockConn.release();
    }
}

export async function rollbackLastMigration(): Promise<string | null> {
    await ensureMigrationsTable();
    const rows = await queryRows<{ name: string }>(
        `SELECT name FROM qdb_schema_migrations ORDER BY applied_at DESC, name DESC LIMIT 1`,
    );
    const lastName = rows[0]?.name;
    if (!lastName) return null;

    const def = MIGRATIONS.find(m => m.name === lastName);
    if (!def || !def.down) {
        throw new Error(`Migration ${lastName} does not define a down() rollback.`);
    }

    await withTransaction(async tx => {
        await def.down!(tx);
        await tx.executeSql(`DELETE FROM qdb_schema_migrations WHERE name = ?`, [lastName]);
    });
    globalForMig.__qdbMigratedDone = false;
    qdbLogger.info("migration_rolled_back", { name: lastName });
    return lastName;
}

export async function ensureDatabaseReady(): Promise<void> {
    if (globalForMig.__qdbMigratedDone) return;
    if (!globalForMig.__qdbMigratingPromise) {
        globalForMig.__qdbMigratingPromise = (async () => {
            const { seedCatalogAndRbac } = await import("../seed");
            await runPendingMigrations();
            await seedCatalogAndRbac();
        })().finally(() => {
            globalForMig.__qdbMigratingPromise = undefined;
        });
    }
    await globalForMig.__qdbMigratingPromise;
}
