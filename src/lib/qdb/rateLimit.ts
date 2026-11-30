import { NextRequest } from "next/server";
import { sha256Hex } from "./crypto";
import { qdbLogger } from "./logger";
import { securityRepository } from "./repositories";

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
        const outcome = await securityRepository.incrementRateLimitBucket({
            bucketKey,
            windowStartMs,
            windowSeconds,
            limit,
        });
        return {
            allowed: outcome.allowed,
            remaining: outcome.remaining,
            retryAfterSeconds,
        };
    } catch (error) {
        qdbLogger.error("rate_limit_db_error", {
            scope,
            message: error instanceof Error ? error.message : String(error),
        });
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
        await securityRepository.insertSecurityEvent(input);
    } catch (error) {
        qdbLogger.error("security_event_insert_error", {
            eventType: input.eventType,
            message: error instanceof Error ? error.message : String(error),
        });
    }
}
