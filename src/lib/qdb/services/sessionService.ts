import { getQdbConfig } from "../config";
import { randomToken, randomUuid, sha256Hex } from "../crypto";
import { generateCsrfToken } from "../csrf";
import { executeSql, queryOne, queryRows, withTransaction } from "../db";
import { logSecurityEvent } from "../rateLimit";
import { signAccessJwt, verifyAccessJwt } from "../security";
import { recordAuditLog, toSafeUserDto } from "./userService";
import { toBool, toIso, type ExtensionAuthContext, type UserRow, type WebSessionContext } from "./types";

interface WebSessionRow {
    id: string;
    user_id: string;
    session_hash: string;
    csrf_token: string;
    mfa_verified_at: Date | string | null;
    expires_at: Date | string;
    revoked_at: Date | string | null;
}

export async function createWebSession(input: {
    userId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    previousRawSessionToken?: string | null;
}): Promise<{ rawSessionToken: string; csrfToken: string; sessionId: string }> {
    const cfg = getQdbConfig();
    // Session fixation prevention: destroy any pre-auth session token first
    if (input.previousRawSessionToken) {
        const oldHash = sha256Hex(input.previousRawSessionToken);
        await executeSql(
            `UPDATE web_sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE session_hash = ? AND revoked_at IS NULL`,
            [oldHash],
        );
    }

    const rawSessionToken = randomToken(32);
    const sessionHash = sha256Hex(rawSessionToken);
    const csrfToken = generateCsrfToken();
    const sessionId = randomUuid();

    await executeSql(
        `INSERT INTO web_sessions
         (id, user_id, session_hash, csrf_token, mfa_verified_at, ip_address, user_agent, expires_at, last_seen_at, revoked_at, created_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), UTC_TIMESTAMP(6), NULL, UTC_TIMESTAMP(6))`,
        [
            sessionId,
            input.userId,
            sessionHash,
            csrfToken,
            (input.ipAddress ?? "").slice(0, 45) || null,
            (input.userAgent ?? "").slice(0, 512) || null,
            cfg.webSessionTtlSeconds,
        ],
    );

    return { rawSessionToken, csrfToken, sessionId };
}

export async function getWebSessionByToken(
    rawSessionToken: string | undefined,
): Promise<WebSessionContext | null> {
    if (!rawSessionToken) return null;
    const sessionHash = sha256Hex(rawSessionToken);
    const row = await queryOne<WebSessionRow>(
        `SELECT id, user_id, session_hash, csrf_token, mfa_verified_at, expires_at, revoked_at
         FROM web_sessions
         WHERE session_hash = ?
           AND revoked_at IS NULL
           AND expires_at > UTC_TIMESTAMP(6)`,
        [sessionHash],
    );
    if (!row) return null;

    const userRow = await queryOne<UserRow>(`SELECT * FROM users WHERE id = ?`, [row.user_id]);
    if (!userRow) return null;

    await executeSql(
        `UPDATE web_sessions SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [row.id],
    );

    const user = await toSafeUserDto(userRow);
    return {
        sessionId: row.id,
        csrfToken: row.csrf_token,
        mfaVerifiedAt: toIso(row.mfa_verified_at),
        user,
    };
}

export async function markWebSessionMfaVerified(sessionId: string): Promise<void> {
    await executeSql(
        `UPDATE web_sessions SET mfa_verified_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [sessionId],
    );
}

export async function revokeWebSessionByToken(rawSessionToken: string | undefined): Promise<void> {
    if (!rawSessionToken) return;
    await executeSql(
        `UPDATE web_sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE session_hash = ? AND revoked_at IS NULL`,
        [sha256Hex(rawSessionToken)],
    );
}

export async function revokeWebSessionByIdForUser(
    sessionId: string,
    userId: string,
): Promise<boolean> {
    const res = await executeSql(
        `UPDATE web_sessions
         SET revoked_at = UTC_TIMESTAMP(6)
         WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
        [sessionId, userId],
    );
    return res.affectedRows === 1;
}

export async function registerExtensionDeviceAndIssueTokens(input: {
    userId: string;
    email: string;
    deviceName: string;
    platform: string;
    extensionVersion: string;
    deviceFingerprint?: string;
    deviceLimit: number;
}): Promise<
    | {
          ok: true;
          deviceId: string;
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
      }
    | { ok: false; code: string; message: string }
> {
    const cfg = getQdbConfig();
    const fpHash = sha256Hex(
        input.deviceFingerprint || `${input.userId}:${input.deviceName}:${randomUuid()}`,
    );

    return withTransaction(async tx => {
        const existingDevices = await tx.queryRows<{
            id: string;
            is_active: number | boolean;
        }>(
            `SELECT id, is_active
             FROM extension_devices
             WHERE user_id = ? AND device_fingerprint_hash = ?
             FOR UPDATE`,
            [input.userId, fpHash],
        );

        let deviceId: string;
        if (existingDevices.length > 0) {
            deviceId = existingDevices[0].id;
            await tx.executeSql(
                `UPDATE extension_devices
                 SET device_name = ?, platform = ?, extension_version = ?,
                     is_active = TRUE, revoked_at = NULL, last_seen_at = UTC_TIMESTAMP(6)
                 WHERE id = ?`,
                [
                    input.deviceName.slice(0, 255),
                    input.platform.slice(0, 64),
                    input.extensionVersion.slice(0, 64),
                    deviceId,
                ],
            );
        } else {
            const activeCountRows = await tx.queryRows<{ cnt: number }>(
                `SELECT COUNT(*) AS cnt FROM extension_devices WHERE user_id = ? AND is_active = TRUE`,
                [input.userId],
            );
            const activeCount = Number(activeCountRows[0]?.cnt ?? 0);
            if (activeCount >= input.deviceLimit) {
                return {
                    ok: false,
                    code: "DEVICE_LIMIT_REACHED",
                    message: `Plan device limit (${input.deviceLimit}) reached. Revoke an unused device in the portal.`,
                };
            }

            deviceId = randomUuid();
            await tx.executeSql(
                `INSERT INTO extension_devices
                 (id, user_id, device_name, platform, extension_version, device_fingerprint_hash, is_active, last_seen_at, created_at, revoked_at)
                 VALUES (?, ?, ?, ?, ?, ?, TRUE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), NULL)`,
                [
                    deviceId,
                    input.userId,
                    input.deviceName.slice(0, 255),
                    input.platform.slice(0, 64),
                    input.extensionVersion.slice(0, 64),
                    fpHash,
                ],
            );
        }

        const rawRefreshToken = randomToken(48);
        const refreshHash = sha256Hex(rawRefreshToken);
        const familyId = randomUuid();
        const refreshRowId = randomUuid();

        await tx.executeSql(
            `INSERT INTO extension_refresh_tokens
             (id, user_id, device_id, token_hash, family_id, parent_token_id, expires_at, used_at, revoked_at, created_at)
             VALUES (?, ?, ?, ?, ?, NULL, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, NULL, UTC_TIMESTAMP(6))`,
            [refreshRowId, input.userId, deviceId, refreshHash, familyId, cfg.refreshTokenTtlSeconds],
        );

        const jwt = signAccessJwt({
            userId: input.userId,
            email: input.email,
            sessionId: familyId,
            deviceId,
        });

        return {
            ok: true,
            deviceId,
            accessToken: jwt.token,
            refreshToken: rawRefreshToken,
            expiresIn: jwt.expiresIn,
        };
    });
}

interface RefreshTokenLockRow {
    id: string;
    user_id: string;
    device_id: string;
    family_id: string;
    expires_at: Date | string;
    used_at: Date | string | null;
    revoked_at: Date | string | null;
}

export type RefreshRotateResult =
    | {
          ok: true;
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
          deviceId: string;
          userId: string;
      }
    | {
          ok: false;
          status: 401 | 403 | 409;
          code: string;
          message: string;
      };

/**
 * Atomic Refresh Token Rotation with SELECT ... FOR UPDATE + Reuse Detection.
 */
export async function rotateExtensionRefreshToken(input: {
    rawRefreshToken: string;
    expectedDeviceId?: string;
    ipAddress?: string | null;
    userAgent?: string | null;
}): Promise<RefreshRotateResult> {
    const cfg = getQdbConfig();
    const tokenHash = sha256Hex(input.rawRefreshToken);

    const txOutcome = await withTransaction(async tx => {
        const rows = await tx.queryRows<RefreshTokenLockRow>(
            `SELECT id, user_id, device_id, family_id, expires_at, used_at, revoked_at
             FROM extension_refresh_tokens
             WHERE token_hash = ?
             FOR UPDATE`,
            [tokenHash],
        );

        if (rows.length === 0) {
            return {
                ok: false as const,
                status: 401 as const,
                code: "INVALID_REFRESH_TOKEN",
                message: "Refresh token is invalid.",
                reuseDetected: false,
            };
        }

        const tokenRow = rows[0];
        if (input.expectedDeviceId && tokenRow.device_id !== input.expectedDeviceId) {
            return {
                ok: false as const,
                status: 401 as const,
                code: "DEVICE_MISMATCH",
                message: "Refresh token does not match device.",
                reuseDetected: false,
            };
        }

        if (tokenRow.revoked_at) {
            return {
                ok: false as const,
                status: 401 as const,
                code: "TOKEN_REVOKED",
                message: "Session has been revoked.",
                reuseDetected: false,
            };
        }

        // Reuse Detection!
        if (tokenRow.used_at) {
            const usedMs = new Date(tokenRow.used_at).getTime();
            const ageSec = (Date.now() - usedMs) / 1000;
            if (ageSec <= cfg.refreshRaceGraceSeconds) {
                return {
                    ok: false as const,
                    status: 409 as const,
                    code: "refresh_raced",
                    message: "Concurrent refresh already rotated this token.",
                    reuseDetected: false,
                };
            }
            // Outside race window => replay attack: revoke entire family!
            await tx.executeSql(
                `UPDATE extension_refresh_tokens
                 SET revoked_at = UTC_TIMESTAMP(6)
                 WHERE family_id = ? AND revoked_at IS NULL`,
                [tokenRow.family_id],
            );
            return {
                ok: false as const,
                status: 401 as const,
                code: "TOKEN_REUSE_DETECTED",
                message: "Refresh token reuse detected. Session family revoked.",
                reuseDetected: true,
                userId: tokenRow.user_id,
                familyId: tokenRow.family_id,
                deviceId: tokenRow.device_id,
            };
        }

        if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
            return {
                ok: false as const,
                status: 401 as const,
                code: "REFRESH_TOKEN_EXPIRED",
                message: "Refresh token expired.",
                reuseDetected: false,
            };
        }

        const userRows = await tx.queryRows<UserRow>(
            `SELECT * FROM users WHERE id = ?`,
            [tokenRow.user_id],
        );
        if (userRows.length === 0 || !toBool(userRows[0].is_active)) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "ACCOUNT_SUSPENDED",
                message: "User account is suspended or inactive.",
                reuseDetected: false,
            };
        }
        if (!toBool(userRows[0].onboarding_completed)) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "ONBOARDING_INCOMPLETE",
                message: "Onboarding must be completed before accessing the extension.",
                reuseDetected: false,
            };
        }

        const deviceRows = await tx.queryRows<{ is_active: number | boolean; revoked_at: Date | null }>(
            `SELECT is_active, revoked_at FROM extension_devices WHERE id = ? AND user_id = ? FOR UPDATE`,
            [tokenRow.device_id, tokenRow.user_id],
        );
        if (
            deviceRows.length === 0 ||
            !toBool(deviceRows[0].is_active) ||
            deviceRows[0].revoked_at
        ) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "DEVICE_REVOKED",
                message: "Device has been revoked.",
                reuseDetected: false,
            };
        }

        // Consume current refresh token and issue successor in same family
        await tx.executeSql(
            `UPDATE extension_refresh_tokens SET used_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [tokenRow.id],
        );
        await tx.executeSql(
            `UPDATE extension_devices SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [tokenRow.device_id],
        );

        const nextRawRefresh = randomToken(48);
        const nextRefreshHash = sha256Hex(nextRawRefresh);
        await tx.executeSql(
            `INSERT INTO extension_refresh_tokens
             (id, user_id, device_id, token_hash, family_id, parent_token_id, expires_at, used_at, revoked_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, NULL, UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                tokenRow.user_id,
                tokenRow.device_id,
                nextRefreshHash,
                tokenRow.family_id,
                tokenRow.id,
                cfg.refreshTokenTtlSeconds,
            ],
        );

        const jwt = signAccessJwt({
            userId: tokenRow.user_id,
            email: userRows[0].email,
            sessionId: tokenRow.family_id,
            deviceId: tokenRow.device_id,
        });

        return {
            ok: true as const,
            accessToken: jwt.token,
            refreshToken: nextRawRefresh,
            expiresIn: jwt.expiresIn,
            deviceId: tokenRow.device_id,
            userId: tokenRow.user_id,
            reuseDetected: false,
        };
    });

    if (!txOutcome.ok) {
        if (txOutcome.reuseDetected) {
            await logSecurityEvent({
                eventType: "TOKEN_REUSE",
                severity: "critical",
                userId: txOutcome.userId,
                ipAddress: input.ipAddress,
                userAgent: input.userAgent,
                requestPath: "/api/quickdb/v1/auth/refresh",
                metadata: {
                    family_id: txOutcome.familyId,
                    device_id: txOutcome.deviceId,
                },
            });
            await recordAuditLog({
                targetUserId: txOutcome.userId,
                action: "SECURITY_REFRESH_FAMILY_REVOKED",
                resourceType: "extension_refresh_tokens",
                resourceId: txOutcome.familyId,
                details: { reason: "reuse_detected", device_id: txOutcome.deviceId },
                ipAddress: input.ipAddress,
            });
        }
        return {
            ok: false,
            status: txOutcome.status,
            code: txOutcome.code,
            message: txOutcome.message,
        };
    }

    return {
        ok: true,
        accessToken: txOutcome.accessToken,
        refreshToken: txOutcome.refreshToken,
        expiresIn: txOutcome.expiresIn,
        deviceId: txOutcome.deviceId,
        userId: txOutcome.userId,
    };
}

export async function authenticateExtensionBearer(
    authHeader: string | null,
): Promise<
    | { ok: true; ctx: ExtensionAuthContext }
    | { ok: false; status: 401 | 403; code: string; message: string }
> {
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return { ok: false, status: 401, code: "invalid_token", message: "Missing bearer token." };
    }
    const rawJwt = authHeader.slice("Bearer ".length).trim();
    const claims = verifyAccessJwt(rawJwt);
    if (!claims) {
        return {
            ok: false,
            status: 401,
            code: "invalid_token",
            message: "Access token is invalid or expired.",
        };
    }

    const revoked = await queryOne<{ jti: string }>(
        `SELECT jti FROM token_revocation_list WHERE jti = ?`,
        [claims.jti],
    );
    if (revoked) {
        return { ok: false, status: 401, code: "invalid_token", message: "Token has been revoked." };
    }

    const device = await queryOne<{ is_active: number | boolean; revoked_at: Date | null }>(
        `SELECT is_active, revoked_at FROM extension_devices WHERE id = ? AND user_id = ?`,
        [claims.device_id, claims.sub],
    );
    if (!device || !toBool(device.is_active) || device.revoked_at) {
        return {
            ok: false,
            status: 403,
            code: "DEVICE_REVOKED",
            message: "Extension device or session has been revoked.",
        };
    }

    const activeFamily = await queryOne<{ id: string }>(
        `SELECT id FROM extension_refresh_tokens
         WHERE family_id = ? AND user_id = ? AND revoked_at IS NULL
         LIMIT 1`,
        [claims.session_id, claims.sub],
    );
    if (!activeFamily) {
        return {
            ok: false,
            status: 403,
            code: "SESSION_REVOKED",
            message: "Extension session has been revoked.",
        };
    }

    const userRow = await queryOne<UserRow>(`SELECT * FROM users WHERE id = ?`, [claims.sub]);
    if (!userRow || !toBool(userRow.is_active)) {
        return {
            ok: false,
            status: 403,
            code: "ACCOUNT_SUSPENDED",
            message: "Account is suspended.",
        };
    }

    const user = await toSafeUserDto(userRow);
    if (!user.onboardingCompleted || !user.termsAcceptedAt) {
        return {
            ok: false,
            status: 403,
            code: "ONBOARDING_INCOMPLETE",
            message: "Complete 3-step onboarding before using the extension.",
        };
    }

    return {
        ok: true,
        ctx: {
            user,
            deviceId: claims.device_id,
            sessionId: claims.session_id,
            jti: claims.jti,
        },
    };
}

export async function revokeCurrentExtensionSession(ctx: ExtensionAuthContext): Promise<void> {
    await executeSql(
        `INSERT IGNORE INTO token_revocation_list (jti, user_id, expires_at, created_at)
         VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE), UTC_TIMESTAMP(6))`,
        [ctx.jti, ctx.user.id],
    );
    await executeSql(
        `UPDATE extension_refresh_tokens
         SET revoked_at = UTC_TIMESTAMP(6)
         WHERE family_id = ? AND user_id = ? AND revoked_at IS NULL`,
        [ctx.sessionId, ctx.user.id],
    );
}

export async function revokeDeviceForUser(deviceId: string, userId: string): Promise<boolean> {
    return withTransaction(async tx => {
        const res = await tx.executeSql(
            `UPDATE extension_devices
             SET is_active = FALSE, revoked_at = UTC_TIMESTAMP(6)
             WHERE id = ? AND user_id = ?`,
            [deviceId, userId],
        );
        if (res.affectedRows !== 1) return false;
        await tx.executeSql(
            `UPDATE extension_refresh_tokens
             SET revoked_at = UTC_TIMESTAMP(6)
             WHERE device_id = ? AND user_id = ? AND revoked_at IS NULL`,
            [deviceId, userId],
        );
        return true;
    });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
    await withTransaction(async tx => {
        await tx.executeSql(
            `UPDATE web_sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND revoked_at IS NULL`,
            [userId],
        );
        await tx.executeSql(
            `UPDATE extension_devices SET is_active = FALSE, revoked_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND is_active = TRUE`,
            [userId],
        );
        await tx.executeSql(
            `UPDATE extension_refresh_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND revoked_at IS NULL`,
            [userId],
        );
    });
}

export async function listUserDevices(userId: string) {
    return queryRows<{
        id: string;
        device_name: string;
        platform: string;
        extension_version: string;
        is_active: number | boolean;
        last_seen_at: Date | string;
        created_at: Date | string;
        revoked_at: Date | string | null;
    }>(
        `SELECT id, device_name, platform, extension_version, is_active, last_seen_at, created_at, revoked_at
         FROM extension_devices
         WHERE user_id = ?
         ORDER BY last_seen_at DESC`,
        [userId],
    );
}
