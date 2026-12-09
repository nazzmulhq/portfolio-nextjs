import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, type QueryExecutor } from "../db";

export const settingsRepository = {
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
};
