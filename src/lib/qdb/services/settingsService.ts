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
import { executeSql, queryOne, queryRows, withTransaction } from "../db";
import { kvDel, kvGet, kvSetEx } from "../redis";
import { inspectUploadedFile } from "../sanitize";
import { getEffectiveEntitlements, invalidateEntitlementCache } from "./entitlementService";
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
    const row = await queryOne<Record<string, unknown>>(
        `SELECT * FROM user_preferences WHERE user_id = ?`,
        [userId],
    );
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
    await executeSql(
        `UPDATE user_preferences SET \`${column}\` = ?, updated_at = UTC_TIMESTAMP(6) WHERE user_id = ?`,
        [JSON.stringify(payload), userId],
    );
}

export async function getSecuritySettingsSnapshot(userId: string) {
    const [oauthLinks, webSessions, devices, loginHistory, mfaRow] = await Promise.all([
        queryRows<{ provider: string; provider_email: string | null; created_at: Date | string }>(
            `SELECT provider, provider_email, created_at FROM oauth_accounts WHERE user_id = ?`,
            [userId],
        ),
        queryRows<{
            id: string;
            ip_address: string | null;
            user_agent: string | null;
            mfa_verified_at: Date | string | null;
            last_seen_at: Date | string;
            created_at: Date | string;
        }>(
            `SELECT id, ip_address, user_agent, mfa_verified_at, last_seen_at, created_at
             FROM web_sessions
             WHERE user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(6)
             ORDER BY last_seen_at DESC`,
            [userId],
        ),
        queryRows<{
            id: string;
            device_name: string;
            platform: string;
            extension_version: string;
            is_active: number | boolean;
            last_seen_at: Date | string;
        }>(
            `SELECT id, device_name, platform, extension_version, is_active, last_seen_at
             FROM extension_devices
             WHERE user_id = ?
             ORDER BY last_seen_at DESC`,
            [userId],
        ),
        queryRows<{
            id: string;
            provider: string;
            surface: string;
            status: string;
            ip_address: string | null;
            created_at: Date | string;
        }>(
            `SELECT id, provider, surface, status, ip_address, created_at
             FROM login_history
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 20`,
            [userId],
        ),
        queryOne<{ verified_at: Date | string | null }>(
            `SELECT verified_at FROM mfa_credentials WHERE user_id = ?`,
            [userId],
        ),
    ]);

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
        await tx.executeSql(
            `INSERT INTO mfa_credentials
             (id, user_id, secret_encrypted, recovery_codes_hash_json, verified_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE
               secret_encrypted = VALUES(secret_encrypted),
               recovery_codes_hash_json = VALUES(recovery_codes_hash_json),
               verified_at = UTC_TIMESTAMP(6),
               updated_at = UTC_TIMESTAMP(6)`,
            [randomUuid(), input.userId, encryptedSecret, JSON.stringify(recoveryHashes)],
        );
        await tx.executeSql(
            `UPDATE users SET mfa_enabled = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [input.userId],
        );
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
    const row = await queryOne<{
        secret_encrypted: Buffer;
        recovery_codes_hash_json: string | string[];
    }>(`SELECT secret_encrypted, recovery_codes_hash_json FROM mfa_credentials WHERE user_id = ?`, [
        input.userId,
    ]);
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
        await executeSql(
            `UPDATE mfa_credentials SET recovery_codes_hash_json = ?, updated_at = UTC_TIMESTAMP(6) WHERE user_id = ?`,
            [JSON.stringify(remaining), input.userId],
        );
        await markWebSessionMfaVerified(input.sessionId);
        return true;
    }

    return false;
}

export async function updateAccountProfile(input: {
    userId: string;
    name: string;
    designation: string;
    organization?: string;
    ipAddress?: string;
}): Promise<void> {
    const user = await queryOne<{ onboarding_meta_json: string | Record<string, unknown> | null }>(
        `SELECT onboarding_meta_json FROM users WHERE id = ?`,
        [input.userId],
    );
    const meta = parseJsonCol<Record<string, unknown>>(user?.onboarding_meta_json, {});
    meta.organization = input.organization ?? "";

    await executeSql(
        `UPDATE users SET name = ?, designation = ?, onboarding_meta_json = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [input.name.trim(), input.designation.trim(), JSON.stringify(meta), input.userId],
    );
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
    const row = await queryOne<{
        is_enabled: number | boolean;
        restricted_features_json: string | string[];
        daily_usage_limit_minutes: number | null;
        content_filter_level: string;
        updated_at: Date | string;
    }>(`SELECT * FROM parental_control_policies WHERE user_id = ?`, [userId]);

    if (!row) {
        return {
            isEnabled: false,
            restrictedFeatures: [] as string[],
            dailyUsageLimitMinutes: null as number | null,
            contentFilterLevel: "moderate",
        };
    }
    return {
        isEnabled: toBool(row.is_enabled),
        restrictedFeatures: parseJsonCol<string[]>(row.restricted_features_json, []),
        dailyUsageLimitMinutes: row.daily_usage_limit_minutes,
        contentFilterLevel: row.content_filter_level,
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
    await executeSql(
        `INSERT INTO parental_control_policies
         (id, user_id, guardian_user_id, is_enabled, restricted_features_json, daily_usage_limit_minutes, content_filter_level, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
         ON DUPLICATE KEY UPDATE
           is_enabled = VALUES(is_enabled),
           restricted_features_json = VALUES(restricted_features_json),
           daily_usage_limit_minutes = VALUES(daily_usage_limit_minutes),
           content_filter_level = VALUES(content_filter_level),
           updated_at = UTC_TIMESTAMP(6)`,
        [
            randomUuid(),
            input.userId,
            input.actorUserId !== input.userId ? input.actorUserId : null,
            input.isEnabled,
            JSON.stringify(input.restrictedFeatures),
            input.dailyUsageLimitMinutes,
            input.contentFilterLevel,
        ],
    );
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
    return queryRows<{
        id: string;
        contact_name: string;
        contact_email: string;
        relationship: string;
        status: string;
        created_at: Date | string;
        verified_at: Date | string | null;
    }>(
        `SELECT id, contact_name, contact_email, relationship, status, created_at, verified_at
         FROM trusted_contacts
         WHERE user_id = ?
         ORDER BY created_at DESC`,
        [userId],
    );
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
    await executeSql(
        `INSERT INTO trusted_contacts
         (id, user_id, contact_name, contact_email, relationship, status, verification_token_hash, created_at, verified_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, UTC_TIMESTAMP(6), NULL)`,
        [
            id,
            input.userId,
            input.contactName.trim(),
            input.contactEmail.trim().toLowerCase(),
            input.relationship.trim(),
            sha256Hex(rawVerifyToken),
        ],
    );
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
    const res = await executeSql(
        `UPDATE trusted_contacts SET status = 'revoked' WHERE id = ? AND user_id = ?`,
        [contactId, userId],
    );
    if (res.affectedRows === 1) {
        await recordAuditLog({
            actorUserId: userId,
            targetUserId: userId,
            action: "TRUSTED_CONTACT_REVOKED",
            resourceType: "trusted_contacts",
            resourceId: contactId,
            ipAddress,
        });
        return true;
    }
    return false;
}

export async function verifyTrustedContactForUser(
    contactId: string,
    userId: string,
): Promise<boolean> {
    const res = await executeSql(
        `UPDATE trusted_contacts
         SET status = 'verified', verified_at = UTC_TIMESTAMP(6)
         WHERE id = ? AND user_id = ? AND status = 'pending'`,
        [contactId, userId],
    );
    return res.affectedRows === 1;
}

// ─── Data & Privacy: Archived Chats, Cloud Storage, GDPR Exports ───

export async function listArchivedChats(userId: string, search = "") {
    if (search.trim()) {
        return queryRows<{
            id: string;
            title: string;
            summary_text: string | null;
            archived_at: Date | string | null;
            updated_at: Date | string;
        }>(
            `SELECT id, title, summary_text, archived_at, updated_at
             FROM ai_conversations
             WHERE user_id = ? AND is_archived = TRUE AND deleted_at IS NULL AND title LIKE ?
             ORDER BY updated_at DESC`,
            [userId, `%${search.trim()}%`],
        );
    }
    return queryRows<{
        id: string;
        title: string;
        summary_text: string | null;
        archived_at: Date | string | null;
        updated_at: Date | string;
    }>(
        `SELECT id, title, summary_text, archived_at, updated_at
         FROM ai_conversations
         WHERE user_id = ? AND is_archived = TRUE AND deleted_at IS NULL
         ORDER BY updated_at DESC`,
        [userId],
    );
}

export async function archiveOrRestoreChat(
    chatId: string,
    userId: string,
    archive: boolean,
): Promise<boolean> {
    const res = await executeSql(
        `UPDATE ai_conversations
         SET is_archived = ?, archived_at = ?, updated_at = UTC_TIMESTAMP(6)
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
        [archive, archive ? new Date() : null, chatId, userId],
    );
    return res.affectedRows === 1;
}

export async function deleteChatForUser(chatId: string, userId: string): Promise<boolean> {
    const res = await executeSql(
        `UPDATE ai_conversations
         SET deleted_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
        [chatId, userId],
    );
    return res.affectedRows === 1;
}

export async function listUserStorageFiles(userId: string) {
    return queryRows<{
        id: string;
        file_name: string;
        mime_type: string;
        size_bytes: number;
        sha256_checksum: string;
        created_at: Date | string;
    }>(
        `SELECT id, file_name, mime_type, size_bytes, sha256_checksum, created_at
         FROM user_storage_files
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY created_at DESC`,
        [userId],
    );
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
        await tx.executeSql(
            `INSERT INTO storage_objects (storage_key, content_blob, created_at)
             VALUES (?, ?, UTC_TIMESTAMP(6))`,
            [storageKey, input.buffer],
        );
        await tx.executeSql(
            `INSERT INTO user_storage_files
             (id, user_id, file_name, storage_key, mime_type, size_bytes, sha256_checksum, created_at, deleted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), NULL)`,
            [
                fileId,
                input.userId,
                safeDisplayName,
                storageKey,
                inspection.detectedMime,
                input.buffer.length,
                checksum,
            ],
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
    return queryOne<{
        id: string;
        file_name: string;
        mime_type: string;
        content_blob: Buffer;
    }>(
        `SELECT f.id, f.file_name, f.mime_type, o.content_blob
         FROM user_storage_files f
         INNER JOIN storage_objects o ON o.storage_key = f.storage_key
         WHERE f.id = ? AND f.user_id = ? AND f.deleted_at IS NULL`,
        [fileId, userId],
    );
}

export async function deleteUserStorageFile(
    fileId: string,
    userId: string,
    ipAddress?: string,
): Promise<boolean> {
    const res = await executeSql(
        `UPDATE user_storage_files
         SET deleted_at = UTC_TIMESTAMP(6)
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
        [fileId, userId],
    );
    if (res.affectedRows === 1) {
        await invalidateEntitlementCache(userId);
        await recordAuditLog({
            actorUserId: userId,
            targetUserId: userId,
            action: "STORAGE_FILE_DELETED",
            resourceType: "user_storage_files",
            resourceId: fileId,
            ipAddress,
        });
        return true;
    }
    return false;
}

export async function getDataPrivacyControls(userId: string) {
    const row = await queryOne<{
        allow_telemetry: number | boolean;
        allow_model_training: number | boolean;
        chat_retention_days: number;
    }>(`SELECT allow_telemetry, allow_model_training, chat_retention_days FROM data_privacy_controls WHERE user_id = ?`, [
        userId,
    ]);

    const exportsList = await queryRows<{
        id: string;
        status: string;
        download_key: string | null;
        expires_at: Date | string | null;
        created_at: Date | string;
    }>(
        `SELECT id, status, download_key, expires_at, created_at
         FROM data_export_jobs
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 10`,
        [userId],
    );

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
    await executeSql(
        `INSERT INTO data_privacy_controls
         (id, user_id, allow_telemetry, allow_model_training, chat_retention_days, updated_at)
         VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
         ON DUPLICATE KEY UPDATE
           allow_telemetry = VALUES(allow_telemetry),
           allow_model_training = VALUES(allow_model_training),
           chat_retention_days = VALUES(chat_retention_days),
           updated_at = UTC_TIMESTAMP(6)`,
        [
            randomUuid(),
            input.userId,
            input.allowTelemetry,
            input.allowModelTraining,
            input.chatRetentionDays,
        ],
    );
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
    const [user, prefs, privacy, chats, files, payments] = await Promise.all([
        queryOne(`SELECT id, email, name, designation, terms_accepted_at, created_at FROM users WHERE id = ?`, [
            userId,
        ]),
        getUserPreferencesBundle(userId),
        queryOne(`SELECT allow_telemetry, allow_model_training, chat_retention_days FROM data_privacy_controls WHERE user_id = ?`, [
            userId,
        ]),
        queryRows(`SELECT id, title, is_archived, created_at FROM ai_conversations WHERE user_id = ? AND deleted_at IS NULL`, [
            userId,
        ]),
        queryRows(`SELECT id, file_name, mime_type, size_bytes, created_at FROM user_storage_files WHERE user_id = ? AND deleted_at IS NULL`, [
            userId,
        ]),
        queryRows(`SELECT id, amount_cents, currency, status, paid_at FROM payments WHERE user_id = ?`, [
            userId,
        ]),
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
        await tx.executeSql(
            `INSERT INTO storage_objects (storage_key, content_blob, created_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
            [downloadKey, exportBundle],
        );
        await tx.executeSql(
            `INSERT INTO data_export_jobs (id, user_id, status, download_key, expires_at, created_at)
             VALUES (?, ?, 'completed', ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 7 DAY), UTC_TIMESTAMP(6))`,
            [jobId, userId, downloadKey],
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
    return queryOne<{ id: string; content_blob: Buffer }>(
        `SELECT j.id, o.content_blob
         FROM data_export_jobs j
         INNER JOIN storage_objects o ON o.storage_key = j.download_key
         WHERE j.id = ? AND j.user_id = ? AND j.status = 'completed'`,
        [jobId, userId],
    );
}

export async function deleteAllUserDataAndHistory(
    userId: string,
    ipAddress?: string,
): Promise<void> {
    await withTransaction(async tx => {
        await tx.executeSql(
            `UPDATE ai_conversations SET deleted_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND deleted_at IS NULL`,
            [userId],
        );
        await tx.executeSql(
            `UPDATE user_storage_files SET deleted_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND deleted_at IS NULL`,
            [userId],
        );
        await tx.executeSql(`DELETE FROM usage_metrics WHERE user_id = ?`, [userId]);
        await tx.executeSql(`DELETE FROM notification_logs WHERE user_id = ?`, [userId]);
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
    await executeSql(
        `UPDATE users SET is_active = FALSE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
        [userId],
    );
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
