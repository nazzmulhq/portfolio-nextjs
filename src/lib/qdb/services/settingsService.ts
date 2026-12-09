import {
    buildOtpAuthUri,
    FieldEncryptor,
    generateRecoveryCodes,
    generateTotpSecret,
    sha256Hex,
    verifyTotpCode,
} from "../crypto";
import { withTransaction } from "../db";
import { kvDel, kvGet, kvGetDel, kvSetEx } from "../redis";
import { settingsRepository, userRepository } from "../repositories";
import { markWebSessionMfaVerified, revokeAllUserSessions } from "./sessionService";
import { parseJsonCol } from "./types";
import { recordAuditLog } from "./userService";

export async function getSecuritySettingsSnapshot(userId: string) {
    const [oauthLinks, webSessions, devices, loginHistory, mfaRow] =
        await settingsRepository.getSecuritySnapshotData(userId);

    return {
        mfaConfigured: Boolean(mfaRow?.verified_at),
        oauthLinks,
        webSessions,
        devices,
        loginHistory,
    };
}

export async function beginMfaEnrollment(userId: string, email: string) {
    const secret = generateTotpSecret();
    await kvSetEx(`mfa_pending:${userId}`, secret, 600);
    return {
        secret,
        otpauthUri: buildOtpAuthUri(email, secret, "QuickDB"),
    };
}

export async function getPendingMfaEnrollmentSecret(userId: string): Promise<string | null> {
    return kvGet(`mfa_pending:${userId}`);
}

export async function confirmAndEnableMfa(input: {
    userId: string;
    sessionId: string;
    totpCode: string;
    ipAddress?: string;
}): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; message: string }> {
    const pendingSecret = await kvGet(`mfa_pending:${input.userId}`);
    if (!pendingSecret) {
        return { ok: false, message: "MFA setup expired. Start enrollment again." };
    }
    if (!verifyTotpCode(pendingSecret, input.totpCode)) {
        return { ok: false, message: "Invalid 6-digit authenticator code." };
    }

    const encryptor = new FieldEncryptor();
    const encryptedSecret = encryptor.encrypt(pendingSecret, input.userId);
    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryHashes = recoveryCodes.map(c => sha256Hex(c));

    await withTransaction(async tx => {
        await settingsRepository.upsertMfaCredential(
            {
                userId: input.userId,
                secretEncrypted: encryptedSecret,
                recoveryHashesJson: JSON.stringify(recoveryHashes),
            },
            tx,
        );
        await userRepository.setMfaEnabled(input.userId, true, tx);
    });

    await kvDel(`mfa_pending:${input.userId}`);
    await markWebSessionMfaVerified(input.sessionId);
    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "MFA_ENABLED",
        resourceType: "mfa_credentials",
        ipAddress: input.ipAddress,
    });

    return { ok: true, recoveryCodes };
}

export async function verifyUserMfaChallenge(input: {
    userId: string;
    sessionId: string;
    code: string;
}): Promise<boolean> {
    const row = await settingsRepository.findMfaCredential(input.userId);
    if (!row) return false;

    const encryptor = new FieldEncryptor();
    const secret = encryptor.decrypt(Buffer.from(row.secret_encrypted), input.userId);
    if (verifyTotpCode(secret, input.code)) {
        await markWebSessionMfaVerified(input.sessionId);
        return true;
    }

    // Check one-time recovery code
    const normalizedCode = input.code.trim().toUpperCase();
    const codeHash = sha256Hex(normalizedCode);
    const hashes = parseJsonCol<string[]>(row.recovery_codes_hash_json, []);
    const idx = hashes.indexOf(codeHash);
    if (idx !== -1) {
        const remaining = hashes.filter((_, i) => i !== idx);
        await settingsRepository.updateMfaRecoveryCodes(
            input.userId,
            JSON.stringify(remaining),
        );
        await markWebSessionMfaVerified(input.sessionId);
        return true;
    }

    return false;
}

export async function updateAccountProfile(input: {
    userId: string;
    name: string;
    designation?: string | null;
    organization?: string;
    ipAddress?: string;
}): Promise<void> {
    const user = await userRepository.findById(input.userId);
    const meta = parseJsonCol<Record<string, unknown>>(user?.onboarding_meta_json, {});
    meta.organization = input.organization ?? "";

    await userRepository.updateProfile({
        userId: input.userId,
        name: input.name.trim(),
        designation: input.designation?.trim() || null,
        onboardingMetaJson: JSON.stringify(meta),
    });
    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "ACCOUNT_PROFILE_UPDATED",
        resourceType: "users",
        resourceId: input.userId,
        ipAddress: input.ipAddress,
    });
}

export async function deactivateUserAccount(userId: string, ipAddress?: string): Promise<void> {
    await userRepository.setActiveState(userId, false);
    await revokeAllUserSessions(userId);
    await recordAuditLog({
        actorUserId: userId,
        targetUserId: userId,
        action: "ACCOUNT_DEACTIVATED_BY_USER",
        resourceType: "users",
        resourceId: userId,
        ipAddress,
    });
}

/** Recovery codes are shown exactly once, right after MFA is enabled. */
export async function stashRecoveryCodesForDisplay(userId: string, codes: string[]): Promise<void> {
    await kvSetEx(`mfa_recovery_display:${userId}`, JSON.stringify(codes), 600);
}

export async function takeRecoveryCodesForDisplay(userId: string): Promise<string[] | null> {
    const raw = await kvGetDel(`mfa_recovery_display:${userId}`);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === "string") : null;
    } catch {
        return null;
    }
}

// ── Profile photo ──

/** Largest photo a member can upload; the portal shows it at most 112 px wide. */
export const MAX_PHOTO_BYTES = 1024 * 1024;

/** The image type from the file's first bytes, never from its name or the browser's claim. SVG is refused (it can carry script). */
function sniffPhotoType(data: Buffer): string | null {
    if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "image/png";
    }
    if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
    if (data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") {
        return "image/webp";
    }
    if (data.length >= 6 && /^GIF8[79]a$/.test(data.toString("ascii", 0, 6))) return "image/gif";
    return null;
}

export async function saveProfilePhoto(
    userId: string,
    data: Buffer,
): Promise<{ ok: true } | { ok: false; code: "photo_too_large" | "photo_type" }> {
    if (data.length === 0 || data.length > MAX_PHOTO_BYTES) return { ok: false, code: "photo_too_large" };
    const contentType = sniffPhotoType(data);
    if (!contentType) return { ok: false, code: "photo_type" };
    await userRepository.savePhoto(userId, contentType, data);
    return { ok: true };
}

export async function removeProfilePhoto(userId: string): Promise<void> {
    await userRepository.deletePhoto(userId);
}

export async function getProfilePhoto(userId: string) {
    return userRepository.getPhoto(userId);
}
