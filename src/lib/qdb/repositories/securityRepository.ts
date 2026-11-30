import { randomUuid } from "../crypto";
import { executeSql, withTransaction } from "../db";

export interface RateLimitCounterOutcome {
    allowed: boolean;
    remaining: number;
}

export const securityRepository = {
    async incrementRateLimitBucket(input: {
        bucketKey: string;
        windowStartMs: number;
        windowSeconds: number;
        limit: number;
    }): Promise<RateLimitCounterOutcome> {
        return withTransaction(async tx => {
            const rows = await tx.queryRows<{ hit_count: number; window_start_ms: number }>(
                `SELECT hit_count, window_start_ms
                 FROM rate_limit_counters
                 WHERE bucket_key = ?
                 FOR UPDATE`,
                [input.bucketKey],
            );

            if (rows.length === 0 || Number(rows[0].window_start_ms) !== input.windowStartMs) {
                await tx.executeSql(
                    `INSERT INTO rate_limit_counters (bucket_key, window_start_ms, hit_count, expires_at)
                     VALUES (?, ?, 1, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND))
                     ON DUPLICATE KEY UPDATE
                       window_start_ms = VALUES(window_start_ms),
                       hit_count = 1,
                       expires_at = VALUES(expires_at)`,
                    [input.bucketKey, input.windowStartMs, input.windowSeconds * 2],
                );
                return {
                    allowed: true,
                    remaining: Math.max(0, input.limit - 1),
                };
            }

            const currentCount = Number(rows[0].hit_count);
            if (currentCount >= input.limit) {
                return {
                    allowed: false,
                    remaining: 0,
                };
            }

            const updated = currentCount + 1;
            await tx.executeSql(
                `UPDATE rate_limit_counters
                 SET hit_count = ?, expires_at = DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND)
                 WHERE bucket_key = ?`,
                [updated, input.windowSeconds * 2, input.bucketKey],
            );
            return {
                allowed: true,
                remaining: Math.max(0, input.limit - updated),
            };
        });
    },

    async insertSecurityEvent(input: {
        eventType: string;
        severity: "low" | "medium" | "high" | "critical";
        userId?: string | null;
        ipAddress?: string | null;
        userAgent?: string | null;
        requestPath?: string | null;
        metadata?: Record<string, unknown>;
    }): Promise<void> {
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
    },
};
