import { getQdbConfig } from "../config";
import { qdbLogger } from "../logger";
import { randomToken, randomUuid, sha256Hex } from "../crypto";
import { generateCsrfToken } from "../csrf";
import { withTransaction } from "../db";
import { logSecurityEvent } from "../rateLimit";
import { authRepository, userRepository } from "../repositories";
import { signAccessJwt, verifyAccessJwt } from "../security";
import { bumpAccessRevision } from "./accessRevision";
import { recordAuditLog, toSafeUserDto } from "./userService";
import { toBool, toIso, type ExtensionAuthContext, type SafeUserDto, type WebSessionContext } from "./types";

export async function createWebSession(input: {
    userId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    previousRawSessionToken?: string | null;
}): Promise<{ rawSessionToken: string; csrfToken: string; sessionId: string }> {
    const cfg = getQdbConfig();
    // Session fixation prevention: destroy any pre-auth session token first
    if (input.previousRawSessionToken) {
        await authRepository.revokeWebSessionByHash(sha256Hex(input.previousRawSessionToken));
    }

    const rawSessionToken = randomToken(32);
    const sessionHash = sha256Hex(rawSessionToken);
    const csrfToken = generateCsrfToken();
    const sessionId = randomUuid();

    await authRepository.insertWebSession({
        id: sessionId,
        userId: input.userId,
        sessionHash,
        csrfToken,
        ipAddress: (input.ipAddress ?? "").slice(0, 45) || null,
        userAgent: (input.userAgent ?? "").slice(0, 512) || null,
        ttlSeconds: cfg.webSessionTtlSeconds,
    });

    return { rawSessionToken, csrfToken, sessionId };
}

const SESSION_TOUCH_INTERVAL_MS = 5 * 60_000;

export async function getWebSessionByToken(
    rawSessionToken: string | undefined,
): Promise<WebSessionContext | null> {
    if (!rawSessionToken) return null;
    const row = await authRepository.findActiveWebSessionWithUser(sha256Hex(rawSessionToken));
    if (!row) return null;

    const { ws_id, ws_csrf_token, ws_mfa_verified_at, ws_last_seen_at, ...userRow } = row;

    // Activity tracking only needs coarse granularity; skip the write on most requests.
    if (Date.now() - new Date(ws_last_seen_at).getTime() > SESSION_TOUCH_INTERVAL_MS) {
        authRepository.touchWebSession(ws_id).catch(error => {
            qdbLogger.error("web_session_touch_failed", {
                message: error instanceof Error ? error.message : String(error),
            });
        });
    }

    const user = await toSafeUserDto(userRow);
    return {
        sessionId: ws_id,
        csrfToken: ws_csrf_token,
        mfaVerifiedAt: toIso(ws_mfa_verified_at),
        user,
    };
}

export async function markWebSessionMfaVerified(sessionId: string): Promise<void> {
    await authRepository.markWebSessionMfaVerified(sessionId);
}

export async function revokeWebSessionByToken(rawSessionToken: string | undefined): Promise<void> {
    if (!rawSessionToken) return;
    await authRepository.revokeWebSessionByHash(sha256Hex(rawSessionToken));
}

export async function revokeWebSessionByIdForUser(
    sessionId: string,
    userId: string,
): Promise<boolean> {
    return authRepository.revokeWebSessionByIdForUser(sessionId, userId);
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
          sessionId: string;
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
        const existingDevice = await authRepository.findDeviceByFingerprintForUpdate(
            input.userId,
            fpHash,
            tx,
        );

        let deviceId: string;
        if (existingDevice) {
            deviceId = existingDevice.id;
            await authRepository.reactivateDevice(
                {
                    deviceId,
                    deviceName: input.deviceName.slice(0, 255),
                    platform: input.platform.slice(0, 64),
                    extensionVersion: input.extensionVersion.slice(0, 64),
                },
                tx,
            );
        } else {
            const activeCount = await authRepository.countActiveDevices(input.userId, tx);
            if (activeCount >= input.deviceLimit) {
                return {
                    ok: false,
                    code: "DEVICE_LIMIT_REACHED",
                    message: `Plan device limit (${input.deviceLimit}) reached. Revoke an unused device in the portal.`,
                };
            }

            deviceId = randomUuid();
            await authRepository.insertDevice(
                {
                    id: deviceId,
                    userId: input.userId,
                    deviceName: input.deviceName.slice(0, 255),
                    platform: input.platform.slice(0, 64),
                    extensionVersion: input.extensionVersion.slice(0, 64),
                    fpHash,
                },
                tx,
            );
        }

        const rawRefreshToken = randomToken(48);
        const refreshHash = sha256Hex(rawRefreshToken);
        const familyId = randomUuid();
        const refreshRowId = randomUuid();

        await authRepository.insertRefreshToken(
            {
                id: refreshRowId,
                userId: input.userId,
                deviceId,
                tokenHash: refreshHash,
                familyId,
                parentTokenId: null,
                ttlSeconds: cfg.refreshTokenTtlSeconds,
            },
            tx,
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
            sessionId: familyId,
            accessToken: jwt.token,
            refreshToken: rawRefreshToken,
            expiresIn: jwt.expiresIn,
        };
    });
}

type RefreshRotateResult =
    | {
          ok: true;
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
          sessionId: string;
          deviceId: string;
          userId: string;
          user: SafeUserDto;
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
        const tokenRow = await authRepository.findRefreshTokenForUpdate(tokenHash, tx);
        if (!tokenRow) {
            return {
                ok: false as const,
                status: 401 as const,
                code: "INVALID_REFRESH_TOKEN",
                message: "Refresh token is invalid.",
                reuseDetected: false,
            };
        }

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
            await authRepository.revokeRefreshFamily(tokenRow.family_id, tx);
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

        const userRow = await userRepository.findById(tokenRow.user_id, tx);
        if (!userRow || !toBool(userRow.is_active)) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "ACCOUNT_SUSPENDED",
                message: "User account is suspended or inactive.",
                reuseDetected: false,
            };
        }
        if (!toBool(userRow.onboarding_completed)) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "ONBOARDING_INCOMPLETE",
                message: "Onboarding must be completed before accessing the extension.",
                reuseDetected: false,
            };
        }

        const device = await authRepository.findDeviceForUser(
            tokenRow.device_id,
            tokenRow.user_id,
            tx,
        );
        if (!device || !toBool(device.is_active) || device.revoked_at) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "DEVICE_REVOKED",
                message: "Device has been revoked.",
                reuseDetected: false,
            };
        }

        await authRepository.markRefreshTokenUsedAndTouchDevice(
            tokenRow.id,
            tokenRow.device_id,
            tx,
        );

        const nextRawRefresh = randomToken(48);
        await authRepository.insertRefreshToken(
            {
                id: randomUuid(),
                userId: tokenRow.user_id,
                deviceId: tokenRow.device_id,
                tokenHash: sha256Hex(nextRawRefresh),
                familyId: tokenRow.family_id,
                parentTokenId: tokenRow.id,
                ttlSeconds: cfg.refreshTokenTtlSeconds,
            },
            tx,
        );

        const jwt = signAccessJwt({
            userId: tokenRow.user_id,
            email: userRow.email,
            sessionId: tokenRow.family_id,
            deviceId: tokenRow.device_id,
        });

        const userDto = await toSafeUserDto(userRow, tx);

        return {
            ok: true as const,
            accessToken: jwt.token,
            refreshToken: nextRawRefresh,
            expiresIn: jwt.expiresIn,
            sessionId: tokenRow.family_id,
            deviceId: tokenRow.device_id,
            userId: tokenRow.user_id,
            user: userDto,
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
                requestPath: "/api/quickdb/auth/refresh",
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
        sessionId: txOutcome.sessionId,
        deviceId: txOutcome.deviceId,
        userId: txOutcome.userId,
        user: txOutcome.user,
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

    if (await authRepository.isJwtRevoked(claims.jti)) {
        return { ok: false, status: 401, code: "invalid_token", message: "Token has been revoked." };
    }

    const device = await authRepository.findDeviceForUser(claims.device_id, claims.sub);
    if (!device || !toBool(device.is_active) || device.revoked_at) {
        return {
            ok: false,
            status: 403,
            code: "DEVICE_REVOKED",
            message: "Extension device or session has been revoked.",
        };
    }

    if (!(await authRepository.hasActiveFamilySession(claims.session_id, claims.sub))) {
        return {
            ok: false,
            status: 403,
            code: "SESSION_REVOKED",
            message: "Extension session has been revoked.",
        };
    }

    const userRow = await userRepository.findById(claims.sub);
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
    await authRepository.revokeJwt(ctx.jti, ctx.user.id);
    await authRepository.revokeRefreshFamily(ctx.sessionId);
}

export async function revokeByRefreshToken(rawRefreshToken: string): Promise<boolean> {
    const tokenHash = sha256Hex(rawRefreshToken);
    return withTransaction(async tx => {
        const tokenRow = await authRepository.findRefreshTokenForUpdate(tokenHash, tx);
        if (!tokenRow) return false;
        await authRepository.revokeRefreshFamily(tokenRow.family_id, tx);
        return true;
    });
}

// Both bump the access revision: an editor signed in on the revoked device or
// session renews within seconds, gets refused, and shows the sign-in wall.
export async function revokeDeviceForUser(deviceId: string, userId: string): Promise<boolean> {
    const revoked = await withTransaction(async tx =>
        authRepository.revokeDeviceAndTokens(deviceId, userId, tx),
    );
    await bumpAccessRevision();
    return revoked;
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
    await withTransaction(async tx => {
        await authRepository.revokeAllForUser(userId, tx);
    });
    await bumpAccessRevision();
}
