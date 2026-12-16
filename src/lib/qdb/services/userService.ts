import { FieldEncryptor, randomUuid } from "../crypto";
import { withTransaction, type QueryExecutor } from "../db";
import { userRepository } from "../repositories";
import { normalizeEmail } from "../sanitize";
import { normalizeOAuthAvatarUrl } from "../oauthAvatar";
import type { RequestGeo } from "../geo";
import { locateRequest } from "../geoip";
import {
    getPlatformPolicy,
    getSignupBlockReason,
    SignupBlockedError,
} from "./platformPolicyService";
import { parseJsonCol, toBool, toIso, type SafeUserDto, type UserRow } from "./types";

async function assertSignupAllowed(email: string): Promise<void> {
    const reason = getSignupBlockReason(await getPlatformPolicy(), email);
    if (reason) throw new SignupBlockedError(reason);
}

/** Same-origin URL of an uploaded photo; the timestamp busts the browser cache after a change. */
export function resolveAvatarUrl(
    userId: string,
    photoStamp: Date | string | null,
    oauthAvatarUrl: string | null,
): string | null {
    if (photoStamp) {
        const version = new Date(photoStamp).getTime() || 0;
        return `/api/quickdb/users/${encodeURIComponent(userId)}/photo?v=${version}`;
    }
    return normalizeOAuthAvatarUrl(oauthAvatarUrl);
}

export async function toSafeUserDto(
    row: UserRow,
    executor?: QueryExecutor,
): Promise<SafeUserDto> {
    const [rbac, photoStamp] = await Promise.all([
        userRepository.getRolesAndPermissions(row.id, executor),
        userRepository.getPhotoStamp(row.id, executor),
    ]);
    const meta = parseJsonCol<Record<string, unknown>>(row.onboarding_meta_json, {});
    return {
        id: row.id,
        email: row.email,
        name: row.name,
        avatarUrl: resolveAvatarUrl(row.id, photoStamp, row.avatar_url),
        hasUploadedPhoto: Boolean(photoStamp),
        designation: row.designation,
        onboardingMeta: {
            team_size: typeof meta.team_size === "string" ? meta.team_size : undefined,
            primary_use_case:
                typeof meta.primary_use_case === "string" ? meta.primary_use_case : undefined,
            organization:
                typeof meta.organization === "string" ? meta.organization : undefined,
        },
        termsAcceptedAt: toIso(row.terms_accepted_at),
        termsVersion: row.terms_version,
        onboardingCompleted: toBool(row.onboarding_completed),
        isActive: toBool(row.is_active),
        isVerified: toBool(row.is_verified),
        mfaEnabled: toBool(row.mfa_enabled),
        roles: rbac.roles,
        permissions: rbac.permissions,
        createdAt: toIso(row.created_at) || new Date().toISOString(),
    };
}

export async function findUserById(userId: string): Promise<SafeUserDto | null> {
    const row = await userRepository.findById(userId);
    if (!row) return null;
    return toSafeUserDto(row);
}

async function ensureUserDefaults(tx: QueryExecutor, userId: string): Promise<void> {
    await userRepository.ensureUserDefaults(userId, tx);
}

export async function resolveOrCreatePasswordlessUser(input: {
    email: string;
    suggestedName?: string | null;
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const email = normalizeEmail(input.email);

    return withTransaction(async tx => {
        const existing = await userRepository.findByEmailForUpdate(email, tx);
        if (existing) {
            if (!toBool(existing.is_verified)) {
                await userRepository.markVerified(existing.id, tx);
                existing.is_verified = 1;
            }
            await ensureUserDefaults(tx, existing.id);
            const dto = await toSafeUserDto(existing, tx);
            return { user: dto, isNew: !dto.onboardingCompleted };
        }

        await assertSignupAllowed(email);
        const userId = randomUuid();
        await userRepository.createUser(
            {
                id: userId,
                email,
                name: input.suggestedName?.trim().slice(0, 100) || null,
            },
            tx,
        );
        await ensureUserDefaults(tx, userId);

        const created = await userRepository.findById(userId, tx);
        if (!created) {
            throw new Error("Created user not found inside transaction.");
        }
        const dto = await toSafeUserDto(created, tx);
        return { user: dto, isNew: true };
    });
}

export async function resolveOrCreateOAuthUser(input: {
    provider: "google" | "github";
    providerUserId: string;
    verifiedEmail: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    oauthTokenPayload?: string | null;
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const email = normalizeEmail(input.verifiedEmail);
    const encryptor = new FieldEncryptor();
    const avatarUrl = normalizeOAuthAvatarUrl(input.avatarUrl);

    return withTransaction(async tx => {
        const linkedUserId = await userRepository.findOAuthUserId(
            input.provider,
            input.providerUserId,
            tx,
        );

        let userId: string;
        let isNew = false;

        if (linkedUserId) {
            userId = linkedUserId;
        } else {
            // Safe Account Linking: match ONLY against verified email
            const byEmail = await userRepository.findByEmailForUpdate(email, tx);
            if (byEmail) {
                userId = byEmail.id;
                if (!toBool(byEmail.is_verified)) {
                    await userRepository.markVerified(userId, tx);
                }
            } else {
                await assertSignupAllowed(email);
                userId = randomUuid();
                isNew = true;
                await userRepository.createUser(
                    {
                        id: userId,
                        email,
                        name: input.displayName?.trim().slice(0, 100) || null,
                    },
                    tx,
                );
            }

            const encryptedTokens = input.oauthTokenPayload
                ? encryptor.encrypt(input.oauthTokenPayload, userId)
                : null;

            await userRepository.linkOAuthAccount(
                {
                    userId,
                    provider: input.provider,
                    providerUserId: input.providerUserId,
                    providerEmail: email,
                    encryptedTokens,
                },
                tx,
            );
        }

        if (avatarUrl) {
            await userRepository.updateAvatarUrl(userId, avatarUrl, tx);
        }

        await ensureUserDefaults(tx, userId);
        const userRow = await userRepository.findById(userId, tx);
        if (!userRow) {
            throw new Error("OAuth resolved user not found inside transaction.");
        }
        const dto = await toSafeUserDto(userRow, tx);
        return { user: dto, isNew: isNew || !dto.onboardingCompleted };
    });
}

export async function recordLoginHistory(input: {
    userId?: string | null;
    email?: string | null;
    provider: string;
    surface: "web" | "vscode";
    status: string;
    ipAddress?: string | null;
    userAgent?: string | null;
}): Promise<void> {
    await userRepository.insertLoginHistory({ ...input, ...(await requestGeo(input.ipAddress)) });
}

/**
 * Where the current request came from: the host's geo headers, else the IP
 * address in the offline database (geoip.ts). Outside a request, the IP alone.
 */
async function requestGeo(ipAddress: string | null | undefined): Promise<RequestGeo> {
    let headers: Awaited<ReturnType<typeof import("next/headers").headers>> | null = null;
    try {
        const mod = await import("next/headers");
        headers = await mod.headers();
    } catch {
        headers = null;
    }
    try {
        return await locateRequest(headers, ipAddress);
    } catch {
        return { country: null, region: null, city: null };
    }
}

export async function recordAuditLog(input: {
    actorUserId?: string | null;
    targetUserId?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    details?: Record<string, unknown>;
    ipAddress?: string | null;
}): Promise<void> {
    await userRepository.insertAuditLog(input);
}
