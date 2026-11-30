import { getQdbConfig } from "../config";
import { randomToken, randomUuid, sha256Hex } from "../crypto";
import { queryOne, withTransaction } from "../db";
import { kvGetDel, kvSetEx } from "../redis";
import { isValidExtensionRedirectUri, verifyPkceS256 } from "../security";
import { getUserEffectivePlanLimits } from "./entitlementService";
import { registerExtensionDeviceAndIssueTokens } from "./sessionService";
import { toBool, type UserRow } from "./types";
import { recordLoginHistory, toSafeUserDto } from "./userService";

export async function createExtensionAuthTransaction(input: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    state: string;
}): Promise<{ txId: string; authorizationUrl: string; expiresIn: number }> {
    const cfg = getQdbConfig();
    if (!isValidExtensionRedirectUri(input.redirectUri)) {
        throw new Error("Invalid loopback redirect_uri.");
    }

    const txId = randomUuid();
    const rawLaunchToken = `ot_${randomToken(32)}`;
    const launchTokenHash = sha256Hex(rawLaunchToken);

    await withTransaction(async tx => {
        await tx.executeSql(
            `INSERT INTO extension_authorization_requests
             (id, client_id, redirect_uri, code_challenge, code_challenge_method, state, launch_token_hash, launch_expires_at, launch_used_at, tx_expires_at, user_id, created_at)
             VALUES (?, ?, ?, ?, 'S256', ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, UTC_TIMESTAMP(6))`,
            [
                txId,
                input.clientId,
                input.redirectUri,
                input.codeChallenge,
                input.state,
                launchTokenHash,
                cfg.launchTokenTtlSeconds,
                cfg.extAuthTxTtlSeconds,
            ],
        );
    });

    await kvSetEx(`ext_launch_token:${launchTokenHash}`, txId, cfg.launchTokenTtlSeconds);

    return {
        txId,
        authorizationUrl: `${cfg.siteUrl}/quickdb/extension/auth?token=${encodeURIComponent(rawLaunchToken)}`,
        expiresIn: cfg.launchTokenTtlSeconds,
    };
}

/**
 * Atomic 30-second single-visit consumption.
 * Uses Redis GETDEL (when configured) AND atomic SQL UPDATE ... WHERE launch_used_at IS NULL.
 */
export async function consumeExtensionLaunchToken(rawToken: string): Promise<string | null> {
    if (!rawToken || rawToken.length < 16) return null;
    const tokenHash = sha256Hex(rawToken);
    const redisKey = `ext_launch_token:${tokenHash}`;

    const kvTxId = await kvGetDel(redisKey);
    if (!kvTxId) {
        return null;
    }

    const claimed = await withTransaction(async tx => {
        const res = await tx.executeSql(
            `UPDATE extension_authorization_requests
             SET launch_used_at = UTC_TIMESTAMP(6)
             WHERE id = ?
               AND launch_token_hash = ?
               AND launch_used_at IS NULL
               AND launch_expires_at > UTC_TIMESTAMP(6)
               AND tx_expires_at > UTC_TIMESTAMP(6)`,
            [kvTxId, tokenHash],
        );
        return res.affectedRows === 1;
    });

    return claimed ? kvTxId : null;
}

export async function issueExtensionAuthorizationCode(input: {
    txId: string;
    userId: string;
}): Promise<
    | { ok: true; redirectUrl: string }
    | { ok: false; code: string; message: string }
> {
    const cfg = getQdbConfig();
    const rawCode = randomToken(32);
    const codeHash = sha256Hex(rawCode);

    return withTransaction(async tx => {
        const userRows = await tx.queryRows<UserRow>(
            `SELECT * FROM users WHERE id = ? FOR UPDATE`,
            [input.userId],
        );
        if (userRows.length === 0 || !toBool(userRows[0].is_active)) {
            return { ok: false, code: "ACCOUNT_SUSPENDED", message: "Account is suspended." };
        }
        const user = userRows[0];
        if (!toBool(user.onboarding_completed) || !user.terms_accepted_at) {
            return {
                ok: false,
                code: "ONBOARDING_INCOMPLETE",
                message: "Onboarding Step 1-3 must be completed before authorizing VS Code.",
            };
        }

        const subRows = await tx.queryRows<{ id: string }>(
            `SELECT id FROM subscriptions WHERE user_id = ? AND status IN ('active', 'trialing') LIMIT 1`,
            [input.userId],
        );
        if (subRows.length === 0) {
            return {
                ok: false,
                code: "SUBSCRIPTION_REQUIRED",
                message: "An active plan subscription is required.",
            };
        }

        const txRows = await tx.queryRows<{
            id: string;
            client_id: string;
            redirect_uri: string;
            code_challenge: string;
            state: string;
            tx_expires_at: Date | string;
        }>(
            `SELECT id, client_id, redirect_uri, code_challenge, state, tx_expires_at
             FROM extension_authorization_requests
             WHERE id = ? AND tx_expires_at > UTC_TIMESTAMP(6)
             FOR UPDATE`,
            [input.txId],
        );
        if (txRows.length === 0) {
            return {
                ok: false,
                code: "TX_EXPIRED",
                message: "Extension login transaction expired. Click Login in VS Code again.",
            };
        }

        const authTx = txRows[0];
        await tx.executeSql(
            `UPDATE extension_authorization_requests SET user_id = ? WHERE id = ?`,
            [input.userId, authTx.id],
        );

        await tx.executeSql(
            `INSERT INTO extension_authorization_codes
             (id, tx_id, user_id, code_hash, client_id, redirect_uri, code_challenge, expires_at, used_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                authTx.id,
                input.userId,
                codeHash,
                authTx.client_id,
                authTx.redirect_uri,
                authTx.code_challenge,
                cfg.authCodeTtlSeconds,
            ],
        );

        const callbackUrl = new URL(authTx.redirect_uri);
        callbackUrl.searchParams.set("code", rawCode);
        callbackUrl.searchParams.set("state", authTx.state);

        return { ok: true, redirectUrl: callbackUrl.toString() };
    });
}

export async function exchangeExtensionAuthCode(input: {
    clientId: string;
    code: string;
    redirectUri: string;
    codeVerifier: string;
    deviceName: string;
    platform: string;
    extensionVersion: string;
    deviceFingerprint?: string;
    ipAddress?: string;
    userAgent?: string;
}): Promise<
    | {
          ok: true;
          accessToken: string;
          refreshToken: string;
          expiresIn: number;
          deviceId: string;
          user: Awaited<ReturnType<typeof toSafeUserDto>>;
      }
    | { ok: false; status: 400 | 401 | 403; code: string; message: string }
> {
    const codeHash = sha256Hex(input.code);

    const claimed = await withTransaction(async tx => {
        const res = await tx.executeSql(
            `UPDATE extension_authorization_codes
             SET used_at = UTC_TIMESTAMP(6)
             WHERE code_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
            [codeHash],
        );
        if (res.affectedRows !== 1) return null;

        const rows = await tx.queryRows<{
            id: string;
            user_id: string;
            client_id: string;
            redirect_uri: string;
            code_challenge: string;
        }>(
            `SELECT id, user_id, client_id, redirect_uri, code_challenge
             FROM extension_authorization_codes
             WHERE code_hash = ?`,
            [codeHash],
        );
        return rows[0] ?? null;
    });

    if (!claimed) {
        return {
            ok: false,
            status: 400,
            code: "INVALID_GRANT",
            message: "Authorization code is invalid, expired, or already used.",
        };
    }

    if (claimed.client_id !== input.clientId || claimed.redirect_uri !== input.redirectUri) {
        return {
            ok: false,
            status: 400,
            code: "CLIENT_MISMATCH",
            message: "Client ID or redirect_uri mismatch.",
        };
    }

    if (!verifyPkceS256(input.codeVerifier, claimed.code_challenge)) {
        return {
            ok: false,
            status: 400,
            code: "INVALID_PKCE",
            message: "PKCE verification failed.",
        };
    }

    const userRow = await queryOne<UserRow>(`SELECT * FROM users WHERE id = ?`, [claimed.user_id]);
    if (!userRow || !toBool(userRow.is_active)) {
        return {
            ok: false,
            status: 403,
            code: "ACCOUNT_SUSPENDED",
            message: "User account is suspended.",
        };
    }

    const userDto = await toSafeUserDto(userRow);
    if (!userDto.onboardingCompleted) {
        return {
            ok: false,
            status: 403,
            code: "ONBOARDING_INCOMPLETE",
            message: "Onboarding must be completed first.",
        };
    }

    const limits = await getUserEffectivePlanLimits(userDto.id);
    const issued = await registerExtensionDeviceAndIssueTokens({
        userId: userDto.id,
        email: userDto.email,
        deviceName: input.deviceName,
        platform: input.platform,
        extensionVersion: input.extensionVersion,
        deviceFingerprint: input.deviceFingerprint,
        deviceLimit: limits.deviceLimit,
    });

    if (!issued.ok) {
        return { ok: false, status: 403, code: issued.code, message: issued.message };
    }

    await recordLoginHistory({
        userId: userDto.id,
        email: userDto.email,
        provider: "vscode_pkce",
        surface: "vscode",
        status: "success",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
    });

    return {
        ok: true,
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        expiresIn: issued.expiresIn,
        deviceId: issued.deviceId,
        user: userDto,
    };
}
