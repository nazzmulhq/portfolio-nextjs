import net from "node:net";
import tls from "node:tls";
import { getQdbConfig } from "./config";
import { executeSql, queryOne, withTransaction } from "./db";
import { qdbLogger } from "./logger";

type RedisValue = string | number | null | RedisValue[];

class MinimalRedisClient {
    private readonly url: URL;

    constructor(redisUrl: string) {
        this.url = new URL(redisUrl);
    }

    private encodeCommand(args: (string | number)[]): Buffer {
        const parts: string[] = [`*${args.length}\r\n`];
        for (const arg of args) {
            const str = String(arg);
            const byteLen = Buffer.byteLength(str, "utf8");
            parts.push(`$${byteLen}\r\n${str}\r\n`);
        }
        return Buffer.from(parts.join(""), "utf8");
    }

    private parseResponse(buf: Buffer): { value: RedisValue; rest: number } | null {
        const text = buf.toString("utf8");
        const crlf = text.indexOf("\r\n");
        if (crlf === -1) return null;
        const prefix = text[0];
        const line = text.slice(1, crlf);

        if (prefix === "+") {
            return { value: line, rest: Buffer.byteLength(text.slice(0, crlf + 2), "utf8") };
        }
        if (prefix === "-") {
            throw new Error(`Redis error: ${line}`);
        }
        if (prefix === ":") {
            return { value: Number(line), rest: Buffer.byteLength(text.slice(0, crlf + 2), "utf8") };
        }
        if (prefix === "$") {
            const len = Number(line);
            const headerBytes = Buffer.byteLength(text.slice(0, crlf + 2), "utf8");
            if (len === -1) {
                return { value: null, rest: headerBytes };
            }
            if (buf.length < headerBytes + len + 2) return null;
            const payload = buf.subarray(headerBytes, headerBytes + len).toString("utf8");
            return { value: payload, rest: headerBytes + len + 2 };
        }
        return null;
    }

    async command(args: (string | number)[]): Promise<RedisValue> {
        const isTls = this.url.protocol === "rediss:";
        const host = this.url.hostname || "127.0.0.1";
        const port = Number(this.url.port || (isTls ? 6380 : 6379));
        const password = decodeURIComponent(this.url.password || "");
        const username = decodeURIComponent(this.url.username || "");
        const dbIndex = this.url.pathname && this.url.pathname.length > 1
            ? Number(this.url.pathname.slice(1))
            : 0;

        return new Promise((resolve, reject) => {
            const socket: net.Socket = isTls
                ? tls.connect({ host, port, servername: host })
                : net.createConnection({ host, port });

            socket.setTimeout(3000);

            const queue: (string | number)[][] = [];
            if (password) {
                queue.push(username ? ["AUTH", username, password] : ["AUTH", password]);
            }
            if (dbIndex > 0 && Number.isFinite(dbIndex)) {
                queue.push(["SELECT", dbIndex]);
            }
            queue.push(args);

            let buffer = Buffer.alloc(0);
            let responsesNeeded = queue.length;
            let lastVal: RedisValue = null;

            const cleanup = () => {
                socket.removeAllListeners();
                socket.destroy();
            };

            socket.on("connect", () => {
                const payload = Buffer.concat(queue.map(cmd => this.encodeCommand(cmd)));
                socket.write(payload);
            });

            socket.on("data", chunk => {
                // Always a Buffer (no setEncoding); the Node 26 types also allow string.
                buffer = Buffer.concat([buffer, typeof chunk === "string" ? Buffer.from(chunk) : chunk]);
                try {
                    while (responsesNeeded > 0) {
                        const parsed = this.parseResponse(buffer);
                        if (!parsed) break;
                        lastVal = parsed.value;
                        buffer = buffer.subarray(parsed.rest);
                        responsesNeeded -= 1;
                    }
                    if (responsesNeeded === 0) {
                        cleanup();
                        resolve(lastVal);
                    }
                } catch (err) {
                    cleanup();
                    reject(err);
                }
            });

            socket.on("timeout", () => {
                cleanup();
                reject(new Error("Redis connection timeout"));
            });

            socket.on("error", err => {
                cleanup();
                reject(err);
            });
        });
    }
}

export const ATOMIC_QUOTA_LUA = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local limit = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
if current >= limit then
    return -1
end
local updated = redis.call('INCR', KEYS[1])
if updated == 1 then
    redis.call('EXPIRE', KEYS[1], ttl)
end
return updated
`;

function getRedisClient(): MinimalRedisClient | null {
    const cfg = getQdbConfig();
    if (!cfg.redisUrl) return null;
    try {
        return new MinimalRedisClient(cfg.redisUrl);
    } catch (err) {
        qdbLogger.warn("redis_url_invalid", {
            message: err instanceof Error ? err.message : String(err),
        });
        return null;
    }
}

export async function kvSetEx(key: string, value: string, ttlSeconds: number): Promise<void> {
    const client = getRedisClient();
    if (client) {
        try {
            await client.command(["SET", key, value, "EX", ttlSeconds]);
            return;
        } catch (err) {
            qdbLogger.warn("redis_set_fallback_mysql", {
                key,
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    await executeSql(
        `INSERT INTO ephemeral_kv_store (kv_key, kv_value, expires_at, created_at)
         VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), UTC_TIMESTAMP(6))
         ON DUPLICATE KEY UPDATE
           kv_value = VALUES(kv_value),
           expires_at = VALUES(expires_at)`,
        [key, value, ttlSeconds],
    );
}

/**
 * Strict atomic single-use GET + DELETE (Redis GETDEL or MySQL row-locked claim + delete).
 */
export async function kvGetDel(key: string): Promise<string | null> {
    const client = getRedisClient();
    if (client) {
        try {
            const val = await client.command(["GETDEL", key]);
            return typeof val === "string" ? val : null;
        } catch (err) {
            qdbLogger.warn("redis_getdel_fallback_mysql", {
                key,
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    return withTransaction(async tx => {
        const rows = await tx.queryRows<{ kv_value: string }>(
            `SELECT kv_value
             FROM ephemeral_kv_store
             WHERE kv_key = ? AND expires_at > UTC_TIMESTAMP(6)
             FOR UPDATE`,
            [key],
        );
        if (rows.length === 0) {
            await tx.executeSql(
                `DELETE FROM ephemeral_kv_store WHERE kv_key = ? AND expires_at <= UTC_TIMESTAMP(6)`,
                [key],
            );
            return null;
        }
        const del = await tx.executeSql(`DELETE FROM ephemeral_kv_store WHERE kv_key = ?`, [key]);
        if (del.affectedRows !== 1) return null;
        return rows[0].kv_value;
    });
}

export async function kvGet(key: string): Promise<string | null> {
    const client = getRedisClient();
    if (client) {
        try {
            const val = await client.command(["GET", key]);
            return typeof val === "string" ? val : null;
        } catch {
            // Fall through to MySQL
        }
    }

    const row = await queryOne<{ kv_value: string }>(
        `SELECT kv_value FROM ephemeral_kv_store WHERE kv_key = ? AND expires_at > UTC_TIMESTAMP(6)`,
        [key],
    );
    return row ? row.kv_value : null;
}

export async function kvDel(key: string): Promise<void> {
    const client = getRedisClient();
    if (client) {
        try {
            await client.command(["DEL", key]);
            return;
        } catch {
            // Fall through to MySQL
        }
    }
    await executeSql(`DELETE FROM ephemeral_kv_store WHERE kv_key = ?`, [key]);
}

export async function atomicCheckAndIncrementQuota(
    key: string,
    limit: number,
    ttlSeconds: number,
): Promise<{ allowed: boolean; current: number }> {
    const client = getRedisClient();
    if (client) {
        try {
            const res = await client.command(["EVAL", ATOMIC_QUOTA_LUA, 1, key, limit, ttlSeconds]);
            const num = typeof res === "number" ? res : Number(res);
            if (num === -1) return { allowed: false, current: limit };
            return { allowed: true, current: num };
        } catch (err) {
            qdbLogger.warn("redis_quota_fallback_mysql", {
                key,
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    return withTransaction(async tx => {
        const rows = await tx.queryRows<{ kv_value: string }>(
            `SELECT kv_value FROM ephemeral_kv_store
             WHERE kv_key = ? AND expires_at > UTC_TIMESTAMP(6)
             FOR UPDATE`,
            [key],
        );
        const current = rows.length > 0 ? Number(rows[0].kv_value) || 0 : 0;
        if (current >= limit) {
            return { allowed: false, current };
        }
        const nextVal = current + 1;
        await tx.executeSql(
            `INSERT INTO ephemeral_kv_store (kv_key, kv_value, expires_at, created_at)
             VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE
               kv_value = VALUES(kv_value),
               expires_at = IF(expires_at <= UTC_TIMESTAMP(6), VALUES(expires_at), expires_at)`,
            [key, String(nextVal), ttlSeconds],
        );
        return { allowed: true, current: nextVal };
    });
}
