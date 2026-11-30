import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, type QueryExecutor } from "../db";

export const settingsRepository = {
    async findPreferencesRow(userId: string) {
        return queryOne<Record<string, unknown>>(
            `SELECT * FROM user_preferences WHERE user_id = ?`,
            [userId],
        );
    },

    async updatePreferenceJsonColumn(
        userId: string,
        column: string,
        jsonValue: string,
    ): Promise<void> {
        await executeSql(
            `UPDATE user_preferences SET \`${column}\` = ?, updated_at = UTC_TIMESTAMP(6) WHERE user_id = ?`,
            [jsonValue, userId],
        );
    },

    async getSecuritySnapshotData(userId: string) {
        return Promise.all([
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
                 FROM extension_devices WHERE user_id = ? ORDER BY last_seen_at DESC`,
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
                 FROM login_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
                [userId],
            ),
            queryOne<{ verified_at: Date | string | null }>(
                `SELECT verified_at FROM mfa_credentials WHERE user_id = ?`,
                [userId],
            ),
        ]);
    },

    async upsertMfaCredential(
        input: {
            userId: string;
            secretEncrypted: Buffer;
            recoveryHashesJson: string;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO mfa_credentials
             (id, user_id, secret_encrypted, recovery_codes_hash_json, verified_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE
               secret_encrypted = VALUES(secret_encrypted),
               recovery_codes_hash_json = VALUES(recovery_codes_hash_json),
               verified_at = UTC_TIMESTAMP(6),
               updated_at = UTC_TIMESTAMP(6)`,
            [randomUuid(), input.userId, input.secretEncrypted, input.recoveryHashesJson],
        );
    },

    async findMfaCredential(userId: string) {
        return queryOne<{
            secret_encrypted: Buffer;
            recovery_codes_hash_json: string | string[];
        }>(`SELECT secret_encrypted, recovery_codes_hash_json FROM mfa_credentials WHERE user_id = ?`, [
            userId,
        ]);
    },

    async updateMfaRecoveryCodes(userId: string, hashesJson: string): Promise<void> {
        await executeSql(
            `UPDATE mfa_credentials SET recovery_codes_hash_json = ?, updated_at = UTC_TIMESTAMP(6) WHERE user_id = ?`,
            [hashesJson, userId],
        );
    },

    async upsertParentalControls(input: {
        userId: string;
        guardianUserId: string | null;
        isEnabled: boolean;
        restrictedFeaturesJson: string;
        dailyLimitMinutes: number | null;
        contentFilterLevel: string;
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
                input.guardianUserId,
                input.isEnabled,
                input.restrictedFeaturesJson,
                input.dailyLimitMinutes,
                input.contentFilterLevel,
            ],
        );
    },

    async listTrustedContacts(userId: string) {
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
             FROM trusted_contacts WHERE user_id = ? ORDER BY created_at DESC`,
            [userId],
        );
    },

    async insertTrustedContact(input: {
        id: string;
        userId: string;
        contactName: string;
        contactEmail: string;
        relationship: string;
        tokenHash: string;
    }): Promise<void> {
        await executeSql(
            `INSERT INTO trusted_contacts
             (id, user_id, contact_name, contact_email, relationship, status, verification_token_hash, created_at, verified_at)
             VALUES (?, ?, ?, ?, ?, 'pending', ?, UTC_TIMESTAMP(6), NULL)`,
            [
                input.id,
                input.userId,
                input.contactName,
                input.contactEmail,
                input.relationship,
                input.tokenHash,
            ],
        );
    },

    async updateTrustedContactStatus(
        contactId: string,
        userId: string,
        status: "verified" | "revoked",
    ): Promise<boolean> {
        const sql =
            status === "verified"
                ? `UPDATE trusted_contacts SET status = 'verified', verified_at = UTC_TIMESTAMP(6) WHERE id = ? AND user_id = ? AND status = 'pending'`
                : `UPDATE trusted_contacts SET status = 'revoked' WHERE id = ? AND user_id = ?`;
        const res = await executeSql(sql, [contactId, userId]);
        return res.affectedRows === 1;
    },

    async insertAiConversation(input: {
        id: string;
        userId: string;
        title: string;
        summaryText: string;
    }): Promise<void> {
        await executeSql(
            `INSERT INTO ai_conversations
             (id, user_id, title, summary_text, is_archived, archived_at, deleted_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, FALSE, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [input.id, input.userId, input.title, input.summaryText],
        );
    },

    async listArchivedChats(userId: string, search: string) {
        const cleaned = search.trim();
        if (cleaned) {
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
                [userId, `%${cleaned}%`],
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
    },

    async setChatArchived(chatId: string, userId: string, archive: boolean): Promise<boolean> {
        const res = await executeSql(
            `UPDATE ai_conversations
             SET is_archived = ?, archived_at = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
            [archive, archive ? new Date() : null, chatId, userId],
        );
        return res.affectedRows === 1;
    },

    async softDeleteChat(chatId: string, userId: string): Promise<boolean> {
        const res = await executeSql(
            `UPDATE ai_conversations
             SET deleted_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
             WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
            [chatId, userId],
        );
        return res.affectedRows === 1;
    },

    async listStorageFiles(userId: string) {
        return queryRows<{
            id: string;
            file_name: string;
            mime_type: string;
            size_bytes: number;
            sha256_checksum: string;
            created_at: Date | string;
        }>(
            `SELECT id, file_name, mime_type, size_bytes, sha256_checksum, created_at
             FROM user_storage_files WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC`,
            [userId],
        );
    },

    async insertStorageObjectAndFile(
        input: {
            fileId: string;
            userId: string;
            fileName: string;
            storageKey: string;
            mimeType: string;
            sizeBytes: number;
            checksum: string;
            buffer: Buffer;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO storage_objects (storage_key, content_blob, created_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
            [input.storageKey, input.buffer],
        );
        await tx.executeSql(
            `INSERT INTO user_storage_files
             (id, user_id, file_name, storage_key, mime_type, size_bytes, sha256_checksum, created_at, deleted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), NULL)`,
            [
                input.fileId,
                input.userId,
                input.fileName,
                input.storageKey,
                input.mimeType,
                input.sizeBytes,
                input.checksum,
            ],
        );
    },

    async findStorageFileBlobScoped(fileId: string, userId: string) {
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
    },

    async softDeleteStorageFileScoped(fileId: string, userId: string): Promise<boolean> {
        const res = await executeSql(
            `UPDATE user_storage_files SET deleted_at = UTC_TIMESTAMP(6)
             WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
            [fileId, userId],
        );
        return res.affectedRows === 1;
    },

    async findPrivacyControls(userId: string) {
        return queryOne<{
            allow_telemetry: number | boolean;
            allow_model_training: number | boolean;
            chat_retention_days: number;
        }>(
            `SELECT allow_telemetry, allow_model_training, chat_retention_days
             FROM data_privacy_controls WHERE user_id = ?`,
            [userId],
        );
    },

    async upsertPrivacyControls(input: {
        userId: string;
        allowTelemetry: boolean;
        allowModelTraining: boolean;
        chatRetentionDays: number;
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
    },

    async listExportJobs(userId: string) {
        return queryRows<{
            id: string;
            status: string;
            download_key: string | null;
            expires_at: Date | string | null;
            created_at: Date | string;
        }>(
            `SELECT id, status, download_key, expires_at, created_at
             FROM data_export_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`,
            [userId],
        );
    },

    async insertGdprExportObjectAndJob(
        input: {
            jobId: string;
            userId: string;
            downloadKey: string;
            bundle: Buffer;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO storage_objects (storage_key, content_blob, created_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
            [input.downloadKey, input.bundle],
        );
        await tx.executeSql(
            `INSERT INTO data_export_jobs (id, user_id, status, download_key, expires_at, created_at)
             VALUES (?, ?, 'completed', ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 7 DAY), UTC_TIMESTAMP(6))`,
            [input.jobId, input.userId, input.downloadKey],
        );
    },

    async findGdprExportBlobScoped(jobId: string, userId: string) {
        return queryOne<{ id: string; content_blob: Buffer }>(
            `SELECT j.id, o.content_blob
             FROM data_export_jobs j
             INNER JOIN storage_objects o ON o.storage_key = j.download_key
             WHERE j.id = ? AND j.user_id = ? AND j.status = 'completed'`,
            [jobId, userId],
        );
    },

    async purgeUserHistory(userId: string, tx: QueryExecutor): Promise<void> {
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
    },

    async collectUserExportRows(userId: string) {
        return Promise.all([
            queryOne(
                `SELECT id, email, name, designation, terms_accepted_at, created_at FROM users WHERE id = ?`,
                [userId],
            ),
            queryOne(
                `SELECT allow_telemetry, allow_model_training, chat_retention_days FROM data_privacy_controls WHERE user_id = ?`,
                [userId],
            ),
            queryRows(
                `SELECT id, title, is_archived, created_at FROM ai_conversations WHERE user_id = ? AND deleted_at IS NULL`,
                [userId],
            ),
            queryRows(
                `SELECT id, file_name, mime_type, size_bytes, created_at FROM user_storage_files WHERE user_id = ? AND deleted_at IS NULL`,
                [userId],
            ),
            queryRows(
                `SELECT id, amount_cents, currency, status, paid_at FROM payments WHERE user_id = ?`,
                [userId],
            ),
        ]);
    },
};
