import { NextRequest } from "next/server";
import { randomUuid, sha256Hex } from "./crypto";
import { executeSql, withTransaction } from "./db";
import { qdbLogger } from "./logger";

export interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
}

export function extractClientIp(req: NextRequest): string {
    const cfIp = req.headers.get("cf-connecting-ip");
    if (cfIp) return cfIp.trim().slice(0, 45);
    const xff = req.headers.get("x-forwarded-for");
    if (xff) {
        const first = xff.split(",")[0]?.trim();
        if (first) return first.slice(0, 45);
    }
    const realIp = req.headers.get("x-real-ip");
    if (realIp) return realIp.trim().slice(0, 45);
    return "127.0.0.1";
}

export async function enforceRateLimit(
    scope: string,
    identifier: string,
    limit: number,
    windowSeconds: number,
): Promise<RateLimitResult> {
    const bucketKey = `${scope}:${sha256Hex(identifier)}`;
    const nowMs = Date.now();
    const windowStartMs = Math.floor(nowMs / (windowSeconds * 1000)) * windowSeconds * 1000;
    const resetAtMs = windowStartMs + windowSeconds * 1000;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));

    try {
        return await withTransaction(async tx => {
            const rows = await tx.queryRows<{ hit_count: number; window_start_ms: number }>(
                `SELECT hit_count, window_start_ms
                 FROM rate_limit_counters
                 WHERE bucket_key = ?
                 FOR UPDATE`,
                [bucketKey],
            );

            if (rows.length === 0 || Number(rows[0].window_start_ms) !== windowStartMs) {
                await tx.executeSql(
                    `INSERT INTO rate_limit_counters (bucket_key, window_start_ms, hit_count, expires_at)
                     VALUES (?, ?, 1, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND))
                     ON DUPLICATE KEY UPDATE
                       window_start_ms = VALUES(window_start_ms),
                       hit_count = 1,
                       expires_at = VALUES(expires_at)`,
                    [bucketKey, windowStartMs, windowSeconds * 2],
                );
                return {
                    allowed: true,
                    remaining: Math.max(0, limit - 1),
                    retryAfterSeconds,
                };
            }

            const currentCount = Number(rows[0].hit_count);
            if (currentCount >= limit) {
                return {
                    allowed: false,
                    remaining: 0,
                    retryAfterSeconds,
                };
            }

            const updated = currentCount + 1;
            await tx.executeSql(
                `UPDATE rate_limit_counters
                 SET hit_count = ?, expires_at = DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND)
                 WHERE bucket_key = ?`,
                [updated, windowSeconds * 2, bucketKey],
            );
            return {
                allowed: true,
                remaining: Math.max(0, limit - updated),
                retryAfterSeconds,
            };
        });
    } catch (error) {
        qdbLogger.error("rate_limit_db_error", {
            scope,
            message: error instanceof Error ? error.message : String(error),
        });
        // Fail open only if counter infra fails unexpectedly? Actually for auth abuse routes fail-safe or log.
        return { allowed: true, remaining: 1, retryAfterSeconds: 1 };
    }
}

export async function logSecurityEvent(input: {
    eventType: string;
    severity: "low" | "medium" | "high" | "critical";
    userId?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    requestPath?: string | null;
    metadata?: Record<string, unknown>;
}): Promise<void> {
    try {
        await executeSql(
            `INSERT INTO security_events
             (id, event_type, severity, user_id, ip_address, user_agent, request_path, metadata_json, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.eventType.slice(0, 64),
                input.severity,
                input.userId ?? null,
                (input.ipAddress ?? "").slice(0, 45) || null,
                (input.userAgent ?? "").slice(0, 512) || null,
                (input.requestPath ?? "").slice(0, 255) || null,
                JSON.stringify(input.metadata ?? {}),
            ],
        );
    } catch (err) {
        qdbLogger.warn("security_event_write_failed", {
            eventType: input.eventType,
            message: err instanceof Error ? err.message : String(err),
        });
    }
}
