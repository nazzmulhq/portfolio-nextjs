import mysql, {
    type Pool,
    type PoolConnection,
    type ResultSetHeader,
    type RowDataPacket,
} from "mysql2/promise";
import { getQdbConfig } from "./config";
import { qdbLogger } from "./logger";

export interface QueryExecutor {
    queryRows<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
    executeSql(sql: string, params?: unknown[]): Promise<{ affectedRows: number; insertId: number }>;
}

const globalForQdb = globalThis as unknown as {
    __qdbPool?: Pool;
    __qdbMigratePromise?: Promise<void>;
};

export function getDbPool(): Pool {
    if (globalForQdb.__qdbPool) {
        return globalForQdb.__qdbPool;
    }
    const cfg = getQdbConfig();
    if (!cfg.databaseUrl) {
        throw new Error("QUICKDB_DATABASE_URL is not configured.");
    }
    const pool = mysql.createPool({
        uri: cfg.databaseUrl,
        connectionLimit: cfg.dbPoolSize,
        waitForConnections: true,
        queueLimit: 0,
        timezone: "Z",
        charset: "utf8mb4",
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000,
    });
    globalForQdb.__qdbPool = pool;
    return pool;
}

export async function closeDbPool(): Promise<void> {
    if (globalForQdb.__qdbPool) {
        await globalForQdb.__qdbPool.end();
        globalForQdb.__qdbPool = undefined;
    }
}

function wrapConnection(conn: Pool | PoolConnection): QueryExecutor {
    return {
        async queryRows<T = Record<string, unknown>>(
            sql: string,
            params: unknown[] = [],
        ): Promise<T[]> {
            const [rows] = await conn.execute<RowDataPacket[]>(sql, params as never);
            return rows as unknown as T[];
        },
        async executeSql(
            sql: string,
            params: unknown[] = [],
        ): Promise<{ affectedRows: number; insertId: number }> {
            const [header] = await conn.execute<ResultSetHeader>(sql, params as never);
            return {
                affectedRows: header.affectedRows ?? 0,
                insertId: header.insertId ?? 0,
            };
        },
    };
}

export async function queryRows<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
): Promise<T[]> {
    const pool = getDbPool();
    return wrapConnection(pool).queryRows<T>(sql, params);
}

export async function queryOne<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
): Promise<T | null> {
    const rows = await queryRows<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
}

export async function executeSql(
    sql: string,
    params: unknown[] = [],
): Promise<{ affectedRows: number; insertId: number }> {
    const pool = getDbPool();
    return wrapConnection(pool).executeSql(sql, params);
}

export async function withTransaction<T>(
    fn: (tx: QueryExecutor) => Promise<T>,
): Promise<T> {
    const pool = getDbPool();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const result = await fn(wrapConnection(conn));
        await conn.commit();
        return result;
    } catch (error) {
        try {
            await conn.rollback();
        } catch (rollbackErr) {
            qdbLogger.error("db_rollback_failed", {
                message: rollbackErr instanceof Error ? rollbackErr.message : String(rollbackErr),
            });
        }
        throw error;
    } finally {
        conn.release();
    }
}

export async function pingDb(): Promise<boolean> {
    try {
        await queryOne("SELECT 1 AS ok");
        return true;
    } catch {
        return false;
    }
}
