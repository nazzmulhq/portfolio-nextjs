import { DEFAULT_USER_PREFERENCES } from "../catalog";
import {
    buildOtpAuthUri,
    FieldEncryptor,
    generateRecoveryCodes,
    generateTotpSecret,
    randomToken,
    randomUuid,
    sha256Hex,
    verifyTotpCode,
} from "../crypto";
import { withTransaction } from "../db";
import { kvDel, kvGet, kvGetDel, kvSetEx } from "../redis";
import { entitlementRepository, settingsRepository, userRepository } from "../repositories";
import { inspectUploadedFile } from "../sanitize";
import {
    getEffectiveEntitlements,
    invalidateEntitlementCache,
} from "./entitlementService";
import { markWebSessionMfaVerified, revokeAllUserSessions } from "./sessionService";
import { parseJsonCol, toBool, toIso } from "./types";
import { recordAuditLog } from "./userService";

export type AppPreferenceCategory =
    | "general"
    | "appearance"
    | "notifications"
    | "voice"
    | "personalization"
    | "pets"
    | "keyboard";

const PREF_COLUMN_MAP: Record<AppPreferenceCategory, string> = {
    general: "general_json",
    appearance: "appearance_json",
    notifications: "notifications_json",
    voice: "voice_json",
    personalization: "personalization_json",
    pets: "pets_json",
    keyboard: "keyboard_json",
};

export async function getUserPreferencesBundle(userId: string) {
    const row = await settingsRepository.findPreferencesRow(userId);
    if (!row) {
        return DEFAULT_USER_PREFERENCES;
    }
    return {
        general: parseJsonCol(row.general_json, DEFAULT_USER_PREFERENCES.general),
        appearance: parseJsonCol(row.appearance_json, DEFAULT_USER_PREFERENCES.appearance),
        notifications: parseJsonCol(row.notifications_json, DEFAULT_USER_PREFERENCES.notifications),
        voice: parseJsonCol(row.voice_json, DEFAULT_USER_PREFERENCES.voice),
        personalization: parseJsonCol(
            row.personalization_json,
            DEFAULT_USER_PREFERENCES.personalization,
        ),
        pets: parseJsonCol(row.pets_json, DEFAULT_USER_PREFERENCES.pets),
        keyboard: parseJsonCol(row.keyboard_json, DEFAULT_USER_PREFERENCES.keyboard),
    };
}

export async function updateUserPreferenceCategory(
    userId: string,
    category: AppPreferenceCategory,
    payload: Record<string, unknown>,
): Promise<void> {
    const column = PREF_COLUMN_MAP[category];
    if (!column) {
        throw new Error("Invalid preference category.");
    }
    await settingsRepository.updatePreferenceJsonColumn(
        userId,
        column,
        JSON.stringify(payload),
    );
}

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

export async function getParentalControls(userId: string) {
    const policy = await entitlementRepository.getParentalPolicy(userId);

    if (!policy) {
        return {
            isEnabled: false,
            restrictedFeatures: [] as string[],
            dailyUsageLimitMinutes: null as number | null,
            contentFilterLevel: "moderate",
        };
    }
    return {
        isEnabled: toBool(policy.is_enabled),
        restrictedFeatures: parseJsonCol<string[]>(policy.restricted_features_json, []),
        dailyUsageLimitMinutes: policy.daily_usage_limit_minutes,
        contentFilterLevel: policy.content_filter_level,
    };
}

export async function updateParentalControls(input: {
    userId: string;
    actorUserId: string;
    isEnabled: boolean;
    restrictedFeatures: string[];
    dailyUsageLimitMinutes: number | null;
    contentFilterLevel: "none" | "moderate" | "strict";
    ipAddress?: string;
}): Promise<void> {
    await settingsRepository.upsertParentalControls({
        userId: input.userId,
        guardianUserId: input.actorUserId !== input.userId ? input.actorUserId : null,
        isEnabled: input.isEnabled,
        restrictedFeaturesJson: JSON.stringify(input.restrictedFeatures),
        dailyLimitMinutes: input.dailyUsageLimitMinutes,
        contentFilterLevel: input.contentFilterLevel,
    });
    await invalidateEntitlementCache(input.userId);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.userId,
        action: "PARENTAL_CONTROLS_UPDATED",
        resourceType: "parental_control_policies",
        details: {
            is_enabled: input.isEnabled,
            restricted_features: input.restrictedFeatures,
        },
        ipAddress: input.ipAddress,
    });
}

export async function listTrustedContacts(userId: string) {
    return settingsRepository.listTrustedContacts(userId);
}

export async function addTrustedContact(input: {
    userId: string;
    contactName: string;
    contactEmail: string;
    relationship: string;
    ipAddress?: string;
}) {
    const id = randomUuid();
    const rawVerifyToken = randomToken(24);
    await settingsRepository.insertTrustedContact({
        id,
        userId: input.userId,
        contactName: input.contactName.trim(),
        contactEmail: input.contactEmail.trim().toLowerCase(),
        relationship: input.relationship.trim(),
        tokenHash: sha256Hex(rawVerifyToken),
    });
    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "TRUSTED_CONTACT_ADDED",
        resourceType: "trusted_contacts",
        resourceId: id,
        ipAddress: input.ipAddress,
    });
}

export async function revokeTrustedContact(
    contactId: string,
    userId: string,
    ipAddress?: string,
): Promise<boolean> {
    const ok = await settingsRepository.updateTrustedContactStatus(contactId, userId, "revoked");
    if (ok) {
        await recordAuditLog({
            actorUserId: userId,
            targetUserId: userId,
            action: "TRUSTED_CONTACT_REVOKED",
            resourceType: "trusted_contacts",
            resourceId: contactId,
            ipAddress,
        });
    }
    return ok;
}

export async function verifyTrustedContactForUser(
    contactId: string,
    userId: string,
): Promise<boolean> {
    return settingsRepository.updateTrustedContactStatus(contactId, userId, "verified");
}

// ─── Data & Privacy: Archived Chats, Cloud Storage, GDPR Exports ───

export async function listArchivedChats(userId: string, search = "") {
    return settingsRepository.listArchivedChats(userId, search);
}

export async function archiveOrRestoreChat(
    chatId: string,
    userId: string,
    archive: boolean,
): Promise<boolean> {
    return settingsRepository.setChatArchived(chatId, userId, archive);
}

export async function deleteChatForUser(chatId: string, userId: string): Promise<boolean> {
    return settingsRepository.softDeleteChat(chatId, userId);
}

export async function listUserStorageFiles(userId: string) {
    return settingsRepository.listStorageFiles(userId);
}

export async function uploadUserStorageFile(input: {
    userId: string;
    fileName: string;
    declaredMime: string;
    buffer: Buffer;
    ipAddress?: string;
}): Promise<{ ok: true; fileId: string } | { ok: false; status: 400 | 403; message: string }> {
    const inspection = inspectUploadedFile(input.buffer, input.declaredMime, input.fileName);
    if (!inspection.valid) {
        return {
            ok: false,
            status: 400,
            message: `File rejected by magic-byte security inspection (${inspection.reason}).`,
        };
    }

    const entitlements = await getEffectiveEntitlements(input.userId);
    const nextUsedMb = entitlements.storage.used_mb + input.buffer.length / (1024 * 1024);
    if (nextUsedMb > entitlements.storage.limit_mb) {
        return {
            ok: false,
            status: 403,
            message: `Storage limit (${entitlements.storage.limit_mb} MB) exceeded.`,
        };
    }

    const fileId = randomUuid();
    const storageKey = `obj_${randomUuid()}`;
    const checksum = sha256Hex(input.buffer);
    // Strip path traversal segments cleanly for display name only (never used as path)
    const safeDisplayName = input.fileName.replace(/[/\\]/g, "_").slice(0, 200) || "upload.bin";

    await withTransaction(async tx => {
        await settingsRepository.insertStorageObjectAndFile(
            {
                fileId,
                userId: input.userId,
                fileName: safeDisplayName,
                storageKey,
                mimeType: inspection.detectedMime,
                sizeBytes: input.buffer.length,
                checksum,
                buffer: input.buffer,
            },
            tx,
        );
    });

    await invalidateEntitlementCache(input.userId);
    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "STORAGE_FILE_UPLOADED",
        resourceType: "user_storage_files",
        resourceId: fileId,
        details: { mime_type: inspection.detectedMime, size_bytes: input.buffer.length },
        ipAddress: input.ipAddress,
    });

    return { ok: true, fileId };
}

/**
 * IDOR-guarded storage file download: strictly scopes WHERE id = ? AND user_id = ?
 */
export async function getUserStorageFileBlob(fileId: string, userId: string) {
    return settingsRepository.findStorageFileBlobScoped(fileId, userId);
}

export async function deleteUserStorageFile(
    fileId: string,
    userId: string,
    ipAddress?: string,
): Promise<boolean> {
    const ok = await settingsRepository.softDeleteStorageFileScoped(fileId, userId);
    if (ok) {
        await invalidateEntitlementCache(userId);
        await recordAuditLog({
            actorUserId: userId,
            targetUserId: userId,
            action: "STORAGE_FILE_DELETED",
            resourceType: "user_storage_files",
            resourceId: fileId,
            ipAddress,
        });
    }
    return ok;
}

export async function getDataPrivacyControls(userId: string) {
    const [row, exportsList] = await Promise.all([
        settingsRepository.findPrivacyControls(userId),
        settingsRepository.listExportJobs(userId),
    ]);

    return {
        allowTelemetry: row ? toBool(row.allow_telemetry) : true,
        allowModelTraining: row ? toBool(row.allow_model_training) : false,
        chatRetentionDays: row ? Number(row.chat_retention_days) : 90,
        exportJobs: exportsList.map(j => ({
            id: j.id,
            status: j.status,
            downloadKey: j.download_key,
            expiresAt: toIso(j.expires_at),
            createdAt: toIso(j.created_at),
        })),
    };
}

export async function updateDataPrivacyControls(input: {
    userId: string;
    allowTelemetry: boolean;
    allowModelTraining: boolean;
    chatRetentionDays: number;
    ipAddress?: string;
}): Promise<void> {
    await settingsRepository.upsertPrivacyControls({
        userId: input.userId,
        allowTelemetry: input.allowTelemetry,
        allowModelTraining: input.allowModelTraining,
        chatRetentionDays: input.chatRetentionDays,
    });
    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "DATA_PRIVACY_CONTROLS_UPDATED",
        resourceType: "data_privacy_controls",
        details: {
            allow_telemetry: input.allowTelemetry,
            allow_model_training: input.allowModelTraining,
            chat_retention_days: input.chatRetentionDays,
        },
        ipAddress: input.ipAddress,
    });
}

export async function createGdprExportJob(userId: string, ipAddress?: string): Promise<string> {
    const [[user, privacy, chats, files, payments], prefs] = await Promise.all([
        settingsRepository.collectUserExportRows(userId),
        getUserPreferencesBundle(userId),
    ]);

    const exportBundle = Buffer.from(
        JSON.stringify(
            {
                exported_at: new Date().toISOString(),
                user,
                preferences: prefs,
                privacy,
                ai_conversations: chats,
                storage_files: files,
                payments,
            },
            null,
            2,
        ),
        "utf8",
    );

    const jobId = randomUuid();
    const downloadKey = `gdpr_export_${randomUuid()}`;

    await withTransaction(async tx => {
        await settingsRepository.insertGdprExportObjectAndJob(
            {
                jobId,
                userId,
                downloadKey,
                bundle: exportBundle,
            },
            tx,
        );
    });

    await recordAuditLog({
        actorUserId: userId,
        targetUserId: userId,
        action: "GDPR_EXPORT_CREATED",
        resourceType: "data_export_jobs",
        resourceId: jobId,
        ipAddress,
    });

    return jobId;
}

export async function downloadGdprExportBlob(jobId: string, userId: string) {
    return settingsRepository.findGdprExportBlobScoped(jobId, userId);
}

export async function deleteAllUserDataAndHistory(
    userId: string,
    ipAddress?: string,
): Promise<void> {
    await withTransaction(async tx => {
        await settingsRepository.purgeUserHistory(userId, tx);
    });

    await invalidateEntitlementCache(userId);
    await recordAuditLog({
        actorUserId: userId,
        targetUserId: userId,
        action: "USER_DATA_HISTORY_CLEARED",
        resourceType: "users",
        resourceId: userId,
        ipAddress,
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
