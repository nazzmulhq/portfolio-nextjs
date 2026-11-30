import { getQdbConfig } from "../config";
import { randomToken, randomUuid, sha256Hex } from "../crypto";
import { withTransaction } from "../db";
import { enforceRateLimit, logSecurityEvent } from "../rateLimit";
import { authRepository, userRepository } from "../repositories";
import { normalizeEmail } from "../sanitize";
import { sendMagicLoginEmail } from "./emailService";
import {
    getPlatformPolicy,
    getSignupBlockReason,
    SignupBlockedError,
    type SignupBlockReason,
} from "./platformPolicyService";
import { hasAdminAccess, toBool, type SafeUserDto } from "./types";
import {
    recordLoginHistory,
    resolveOrCreatePasswordlessUser,
    toSafeUserDto,
} from "./userService";

export type LoginIntent = "member" | "admin";

export interface RequestMagicLinkResult {
    ok: boolean;
    rateLimited?: boolean;
    devPreviewKey?: string;
}

/**
 * Decides whether a link may be sent without revealing whether an account
 * exists: callers always show the same "check your inbox" screen.
 */
async function shouldSendMagicLink(
    email: string,
    intent: LoginIntent,
): Promise<{ send: boolean; reason?: string }> {
    const existing = await userRepository.findByEmail(email);
    if (intent === "admin") {
        if (!existing || !toBool(existing.is_active)) return { send: false, reason: "admin_unknown" };
        const dto = await toSafeUserDto(existing);
        return hasAdminAccess(dto) ? { send: true } : { send: false, reason: "admin_not_authorized" };
    }
    if (existing) return { send: true };
    const blocked = getSignupBlockReason(await getPlatformPolicy(), email);
    return blocked ? { send: false, reason: blocked } : { send: true };
}

export async function requestMagicLink(input: {
    email: string;
    extAuthTxId?: string | null;
    ipAddress: string;
    intent?: LoginIntent;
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

    const intent: LoginIntent = input.intent === "admin" ? "admin" : "member";
    const decision = await shouldSendMagicLink(email, intent);
    if (!decision.send) {
        await logSecurityEvent({
            eventType: intent === "admin" ? "ADMIN_LOGIN_LINK_REFUSED" : "SIGNUP_BLOCKED",
            severity: intent === "admin" ? "medium" : "low",
            ipAddress: input.ipAddress,
            requestPath: "/api/quickdb/auth/email/request",
            metadata: { reason: decision.reason },
        });
        return { ok: true };
    }

    const rawToken = randomToken(32);
    const tokenHash = sha256Hex(rawToken);
    const id = randomUuid();

    await withTransaction(async tx => {
        await authRepository.insertMagicLink(
            {
                id,
                email,
                tokenHash,
                extAuthTxId: input.extAuthTxId ?? null,
                ttlSeconds: cfg.magicLinkTtlSeconds,
                ipAddress: input.ipAddress.slice(0, 45),
            },
            tx,
        );
    });

    const intentParam = intent === "admin" ? "&intent=admin" : "";
    const magicUrl = `${cfg.siteUrl}/quickdb/auth/email/verify?token=${encodeURIComponent(rawToken)}${intentParam}`;
    const { devPreviewKey } = await sendMagicLoginEmail({
        email,
        magicUrl,
        isExtensionFlow: Boolean(input.extAuthTxId),
    });

    return { ok: true, devPreviewKey };
}

export async function checkMagicLinkPreviewStatus(rawToken: string): Promise<boolean> {
    if (!rawToken || rawToken.length < 20) return false;
    return authRepository.hasValidMagicLink(sha256Hex(rawToken));
}

export async function consumeMagicLink(input: {
    rawToken: string;
    ipAddress: string;
    userAgent: string;
}): Promise<
    | { ok: true; user: SafeUserDto; isNew: boolean; extAuthTxId: string | null }
    | { ok: false; reason: "expired_or_used" | "suspended" | SignupBlockReason }
> {
    const tokenHash = sha256Hex(input.rawToken);
    const claimed = await withTransaction(async tx =>
        authRepository.claimMagicLinkAtomic(tokenHash, tx),
    );

    if (!claimed) {
        return { ok: false, reason: "expired_or_used" };
    }

    let resolved: Awaited<ReturnType<typeof resolveOrCreatePasswordlessUser>>;
    try {
        resolved = await resolveOrCreatePasswordlessUser({ email: claimed.email });
    } catch (error) {
        if (error instanceof SignupBlockedError) return { ok: false, reason: error.reason };
        throw error;
    }
    const { user, isNew } = resolved;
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
