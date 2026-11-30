import { getQdbConfig } from "../config";
import { randomToken, randomUuid, sha256Hex } from "../crypto";
import { queryOne, withTransaction } from "../db";
import { enforceRateLimit, logSecurityEvent } from "../rateLimit";
import { normalizeEmail } from "../sanitize";
import { sendMagicLoginEmail } from "./emailService";
import { recordLoginHistory, resolveOrCreatePasswordlessUser } from "./userService";
import type { SafeUserDto } from "./types";

export interface RequestMagicLinkResult {
    ok: boolean;
    rateLimited?: boolean;
    devPreviewKey?: string;
}

export async function requestMagicLink(input: {
    email: string;
    extAuthTxId?: string | null;
    ipAddress: string;
}): Promise<RequestMagicLinkResult> {
    const cfg = getQdbConfig();
    const email = normalizeEmail(input.email);

    // Multi-dimensional rate limit: per IP and per normalized email (1/min, 5/hr)
    const ipLimit = await enforceRateLimit("magic_ip", input.ipAddress, 15, 60);
    const emailMinuteLimit = await enforceRateLimit("magic_email_1m", email, 1, 60);
    const emailHourLimit = await enforceRateLimit("magic_email_1h", email, 5, 3600);

    if (!ipLimit.allowed || !emailMinuteLimit.allowed || !emailHourLimit.allowed) {
        await logSecurityEvent({
            eventType: "RATE_LIMIT",
            severity: "medium",
            ipAddress: input.ipAddress,
            requestPath: "/api/quickdb/auth/email/request",
            metadata: { scope: !ipLimit.allowed ? "ip" : "email" },
        });
        return { ok: false, rateLimited: true };
    }

    const rawToken = randomToken(32);
    const tokenHash = sha256Hex(rawToken);
    const id = randomUuid();

    await withTransaction(async tx => {
        await tx.executeSql(
            `INSERT INTO magic_login_tokens
             (id, email, token_hash, ext_auth_tx_id, expires_at, used_at, ip_address, created_at)
             VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, ?, UTC_TIMESTAMP(6))`,
            [
                id,
                email,
                tokenHash,
                input.extAuthTxId ?? null,
                cfg.magicLinkTtlSeconds,
                input.ipAddress.slice(0, 45),
            ],
        );
    });

    const magicUrl = `${cfg.siteUrl}/quickdb/auth/email/verify?token=${encodeURIComponent(rawToken)}`;
    const { devPreviewKey } = await sendMagicLoginEmail({
        email,
        magicUrl,
        isExtensionFlow: Boolean(input.extAuthTxId),
    });

    return { ok: true, devPreviewKey };
}

export async function checkMagicLinkPreviewStatus(rawToken: string): Promise<boolean> {
    if (!rawToken || rawToken.length < 20) return false;
    const tokenHash = sha256Hex(rawToken);
    const row = await queryOne<{ id: string }>(
        `SELECT id FROM magic_login_tokens
         WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
        [tokenHash],
    );
    return Boolean(row);
}

export async function consumeMagicLink(input: {
    rawToken: string;
    ipAddress: string;
    userAgent: string;
}): Promise<
    | { ok: true; user: SafeUserDto; isNew: boolean; extAuthTxId: string | null }
    | { ok: false; reason: "expired_or_used" | "suspended" }
> {
    const tokenHash = sha256Hex(input.rawToken);

    const claimed = await withTransaction(async tx => {
        const res = await tx.executeSql(
            `UPDATE magic_login_tokens
             SET used_at = UTC_TIMESTAMP(6)
             WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
            [tokenHash],
        );
        if (res.affectedRows !== 1) {
            return null;
        }
        const rows = await tx.queryRows<{ email: string; ext_auth_tx_id: string | null }>(
            `SELECT email, ext_auth_tx_id FROM magic_login_tokens WHERE token_hash = ?`,
            [tokenHash],
        );
        return rows[0] ?? null;
    });

    if (!claimed) {
        return { ok: false, reason: "expired_or_used" };
    }

    const { user, isNew } = await resolveOrCreatePasswordlessUser({ email: claimed.email });
    if (!user.isActive) {
        return { ok: false, reason: "suspended" };
    }

    await recordLoginHistory({
        userId: user.id,
        email: user.email,
        provider: "email_magic_link",
        surface: claimed.ext_auth_tx_id ? "vscode" : "web",
        status: "success",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
    });

    return {
        ok: true,
        user,
        isNew,
        extAuthTxId: claimed.ext_auth_tx_id,
    };
}
