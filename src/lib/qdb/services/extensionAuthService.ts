import { getQdbConfig } from "../config";
import { randomToken, randomUuid, sha256Hex } from "../crypto";
import { withTransaction } from "../db";
import { kvGetDel, kvSetEx } from "../redis";
import { authRepository, entitlementRepository, userRepository } from "../repositories";
import {
    isValidClientTransactionRedirectUri,
    isValidExtensionRedirectUri,
    verifyPkceS256,
} from "../security";
import { getUserEffectivePlanLimits } from "./entitlementService";
import { registerExtensionDeviceAndIssueTokens } from "./sessionService";
import { toBool } from "./types";
import { recordLoginHistory, toSafeUserDto } from "./userService";

export async function createExtensionAuthTransaction(input: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    state: string;
    allowClientTransactionUris?: boolean;
}): Promise<{ txId: string; authorizationUrl: string; expiresIn: number }> {
    const cfg = getQdbConfig();
    const validUri = input.allowClientTransactionUris
        ? isValidClientTransactionRedirectUri(input.redirectUri)
        : isValidExtensionRedirectUri(input.redirectUri);
    if (!validUri) {
        throw new Error("Invalid redirect_uri.");
    }

    const txId = randomUuid();
    const rawLaunchToken = `ot_${randomToken(32)}`;
    const launchTokenHash = sha256Hex(rawLaunchToken);

    await withTransaction(async tx => {
        await authRepository.insertExtensionAuthRequest(
            {
                txId,
                clientId: input.clientId,
                redirectUri: input.redirectUri,
                codeChallenge: input.codeChallenge,
                state: input.state,
                launchTokenHash,
                launchTtlSeconds: cfg.launchTokenTtlSeconds,
                txTtlSeconds: cfg.extAuthTxTtlSeconds,
            },
            tx,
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
    const cfg = getQdbConfig();
    const tokenHash = sha256Hex(rawToken);
    const redisKey = `ext_launch_token:${tokenHash}`;

    const kvTxId = await kvGetDel(redisKey);
    if (cfg.redisUrl && !kvTxId) {
        return null;
    }

    return withTransaction(async tx => {
        if (kvTxId) {
            const ok = await authRepository.claimLaunchTokenAtomic(kvTxId, tokenHash, tx);
            return ok ? kvTxId : null;
        }
        return authRepository.claimLaunchTokenByHashAtomic(tokenHash, tx);
    });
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
        const user = await userRepository.findByIdForUpdate(input.userId, tx);
        if (!user || !toBool(user.is_active)) {
            return { ok: false, code: "ACCOUNT_SUSPENDED", message: "Account is suspended." };
        }
        if (!toBool(user.onboarding_completed) || !user.terms_accepted_at) {
            return {
                ok: false,
                code: "ONBOARDING_INCOMPLETE",
                message: "Onboarding Step 1-3 must be completed before authorizing VS Code.",
            };
        }

        const hasSub = await entitlementRepository.hasActiveSubscription(input.userId, tx);
        if (!hasSub) {
            return {
                ok: false,
                code: "SUBSCRIPTION_REQUIRED",
                message: "An active plan subscription is required.",
            };
        }

        const authTx = await authRepository.findActiveAuthTxForUpdate(input.txId, tx);
        if (!authTx) {
            return {
                ok: false,
                code: "TX_EXPIRED",
                message: "Extension login transaction expired. Click Login in QuickDB again.",
            };
        }

        await authRepository.bindUserToAuthTxAndInsertCode(
            {
                codeId: randomUuid(),
                txId: authTx.id,
                userId: input.userId,
                codeHash,
                clientId: authTx.client_id,
                redirectUri: authTx.redirect_uri,
                codeChallenge: authTx.code_challenge,
                ttlSeconds: cfg.authCodeTtlSeconds,
            },
            tx,
        );

        const callbackUrl = new URL(authTx.redirect_uri);
        callbackUrl.searchParams.set("code", rawCode);
        callbackUrl.searchParams.set("state", authTx.state);

        return { ok: true, redirectUrl: callbackUrl.toString() };
    });
}

export async function exchangeExtensionAuthCode(input: {
    clientId?: string;
    code: string;
    redirectUri?: string;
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
          sessionId: string;
          deviceId: string;
          user: Awaited<ReturnType<typeof toSafeUserDto>>;
      }
    | { ok: false; status: 400 | 401 | 403; code: string; message: string }
> {
    const codeHash = sha256Hex(input.code);

    const claimed = await withTransaction(async tx =>
        authRepository.claimAuthorizationCodeAtomic(codeHash, tx),
    );

    if (!claimed) {
        return {
            ok: false,
            status: 400,
            code: "INVALID_GRANT",
            message: "Authorization code is invalid, expired, or already used.",
        };
    }

    if (input.clientId && claimed.client_id !== input.clientId) {
        return {
            ok: false,
            status: 400,
            code: "CLIENT_MISMATCH",
            message: "Client ID mismatch.",
        };
    }

    if (input.redirectUri && claimed.redirect_uri !== input.redirectUri) {
        return {
            ok: false,
            status: 400,
            code: "CLIENT_MISMATCH",
            message: "redirect_uri mismatch.",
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

    const userRow = await userRepository.findById(claimed.user_id);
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
        sessionId: issued.sessionId,
        deviceId: issued.deviceId,
        user: userDto,
    };
}
