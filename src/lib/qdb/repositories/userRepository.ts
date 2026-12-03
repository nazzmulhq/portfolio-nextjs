import { DEFAULT_USER_PREFERENCES } from "../catalog";
import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, type QueryExecutor } from "../db";
import type { UserRow } from "../services/types";

function runner(tx?: QueryExecutor) {
    return {
        rows: <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
            tx ? tx.queryRows<T>(sql, params) : queryRows<T>(sql, params),
        one: async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
            if (tx) {
                const res = await tx.queryRows<T>(sql, params);
                return res.length > 0 ? res[0] : null;
            }
            return queryOne<T>(sql, params);
        },
        exec: (sql: string, params: unknown[] = []) =>
            tx ? tx.executeSql(sql, params) : executeSql(sql, params),
    };
}

export const userRepository = {
    async findById(userId: string, tx?: QueryExecutor): Promise<UserRow | null> {
        return runner(tx).one<UserRow>(`SELECT * FROM users WHERE id = ?`, [userId]);
    },

    async findByIdForUpdate(userId: string, tx: QueryExecutor): Promise<UserRow | null> {
        return runner(tx).one<UserRow>(`SELECT * FROM users WHERE id = ? FOR UPDATE`, [userId]);
    },

    async findByEmail(email: string, tx?: QueryExecutor): Promise<UserRow | null> {
        return runner(tx).one<UserRow>(`SELECT * FROM users WHERE email = ?`, [email]);
    },

    async findByEmailForUpdate(email: string, tx: QueryExecutor): Promise<UserRow | null> {
        return runner(tx).one<UserRow>(`SELECT * FROM users WHERE email = ? FOR UPDATE`, [email]);
    },

    async createUser(
        input: { id: string; email: string; name: string | null },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO users
             (id, email, name, designation, onboarding_meta_json, terms_accepted_at, terms_version, onboarding_completed, is_active, is_verified, mfa_enabled, created_at, updated_at)
             VALUES (?, ?, ?, NULL, NULL, NULL, NULL, FALSE, TRUE, TRUE, FALSE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [input.id, input.email, input.name],
        );
    },

    async markVerified(userId: string, tx: QueryExecutor): Promise<void> {
        await tx.executeSql(
            `UPDATE users SET is_verified = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [userId],
        );
    },

    async updateStep1(
        input: { userId: string; name: string; termsVersion: string },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE users
             SET name = ?, terms_accepted_at = COALESCE(terms_accepted_at, UTC_TIMESTAMP(6)),
                 terms_version = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.name, input.termsVersion, input.userId],
        );
    },

    async updateStep2(
        input: { userId: string; designation: string; onboardingMetaJson: string },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE users
             SET designation = ?, onboarding_meta_json = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.designation, input.onboardingMetaJson, input.userId],
        );
    },

    async markOnboardingCompleted(userId: string, tx: QueryExecutor): Promise<void> {
        await tx.executeSql(
            `UPDATE users SET onboarding_completed = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [userId],
        );
    },

    async updateProfile(
        input: { userId: string; name: string; designation: string | null; onboardingMetaJson: string },
        tx?: QueryExecutor,
    ): Promise<void> {
        await runner(tx).exec(
            `UPDATE users SET name = ?, designation = ?, onboarding_meta_json = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [input.name, input.designation, input.onboardingMetaJson, input.userId],
        );
    },

    async updateAvatarUrl(userId: string, avatarUrl: string, tx: QueryExecutor): Promise<void> {
        await tx.executeSql(
            `UPDATE users SET avatar_url = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [avatarUrl, userId],
        );
    },

    async setActiveState(userId: string, isActive: boolean, tx?: QueryExecutor): Promise<void> {
        await runner(tx).exec(
            `UPDATE users SET is_active = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [isActive, userId],
        );
    },

    async setMfaEnabled(userId: string, enabled: boolean, tx?: QueryExecutor): Promise<void> {
        await runner(tx).exec(
            `UPDATE users SET mfa_enabled = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [enabled, userId],
        );
    },

    async findOAuthUserId(
        provider: "google" | "github",
        providerUserId: string,
        tx: QueryExecutor,
    ): Promise<string | null> {
        const row = await runner(tx).one<{ user_id: string }>(
            `SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_user_id = ?`,
            [provider, providerUserId],
        );
        return row?.user_id ?? null;
    },

    async linkOAuthAccount(
        input: {
            userId: string;
            provider: "google" | "github";
            providerUserId: string;
            providerEmail: string;
            encryptedTokens: Buffer | null;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO oauth_accounts
             (id, user_id, provider, provider_user_id, provider_email, encrypted_tokens, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.userId,
                input.provider,
                input.providerUserId,
                input.providerEmail,
                input.encryptedTokens,
            ],
        );
    },

    async getRolesAndPermissions(
        userId: string,
        tx?: QueryExecutor,
    ): Promise<{ roles: string[]; permissions: string[] }> {
        const r = runner(tx);
        const [roleRows, permRows] = await Promise.all([
            r.rows<{ code: string }>(
                `SELECT r.code
                 FROM roles r
                 INNER JOIN user_roles ur ON ur.role_id = r.id
                 WHERE ur.user_id = ?`,
                [userId],
            ),
            r.rows<{ code: string }>(
                `SELECT DISTINCT p.code
                 FROM permissions p
                 INNER JOIN role_permissions rp ON rp.permission_id = p.id
                 INNER JOIN user_roles ur ON ur.role_id = rp.role_id
                 WHERE ur.user_id = ?`,
                [userId],
            ),
        ]);
        return {
            roles: roleRows.map(item => item.code),
            permissions: permRows.map(item => item.code),
        };
    },

    async ensureUserDefaults(userId: string, tx: QueryExecutor): Promise<void> {
        const memberRole = await tx.queryRows<{ id: string }>(
            `SELECT id FROM roles WHERE code = 'user'`,
            [],
        );
        if (memberRole.length > 0) {
            await tx.executeSql(
                `INSERT IGNORE INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, UTC_TIMESTAMP(6))`,
                [userId, memberRole[0].id],
            );
        }

        await tx.executeSql(
            `INSERT IGNORE INTO user_preferences
             (id, user_id, general_json, appearance_json, notifications_json, voice_json, personalization_json, pets_json, keyboard_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                userId,
                JSON.stringify(DEFAULT_USER_PREFERENCES.general),
                JSON.stringify(DEFAULT_USER_PREFERENCES.appearance),
                JSON.stringify(DEFAULT_USER_PREFERENCES.notifications),
                JSON.stringify(DEFAULT_USER_PREFERENCES.voice),
                JSON.stringify(DEFAULT_USER_PREFERENCES.personalization),
                JSON.stringify(DEFAULT_USER_PREFERENCES.pets),
                JSON.stringify(DEFAULT_USER_PREFERENCES.keyboard),
            ],
        );

        await tx.executeSql(
            `INSERT IGNORE INTO data_privacy_controls
             (id, user_id, allow_telemetry, allow_model_training, chat_retention_days, updated_at)
             VALUES (?, ?, TRUE, FALSE, 90, UTC_TIMESTAMP(6))`,
            [randomUuid(), userId],
        );

        await tx.executeSql(
            `INSERT IGNORE INTO parental_control_policies
             (id, user_id, guardian_user_id, is_enabled, restricted_features_json, daily_usage_limit_minutes, content_filter_level, updated_at)
             VALUES (?, ?, NULL, FALSE, '[]', NULL, 'moderate', UTC_TIMESTAMP(6))`,
            [randomUuid(), userId],
        );
    },

    async insertLoginHistory(input: {
        userId?: string | null;
        email?: string | null;
        provider: string;
        surface: "web" | "vscode";
        status: string;
        ipAddress?: string | null;
        userAgent?: string | null;
    }): Promise<void> {
        await executeSql(
            `INSERT INTO login_history
             (id, user_id, email, provider, surface, status, ip_address, user_agent, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.userId ?? null,
                input.email ?? null,
                input.provider.slice(0, 32),
                input.surface,
                input.status.slice(0, 32),
                (input.ipAddress ?? "").slice(0, 45) || null,
                (input.userAgent ?? "").slice(0, 512) || null,
            ],
        );
    },

    async insertAuditLog(input: {
        actorUserId?: string | null;
        targetUserId?: string | null;
        action: string;
        resourceType: string;
        resourceId?: string | null;
        details?: Record<string, unknown>;
        ipAddress?: string | null;
    }): Promise<void> {
        await executeSql(
            `INSERT INTO audit_logs
             (id, actor_user_id, target_user_id, action, resource_type, resource_id, details_json, ip_address, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.actorUserId ?? null,
                input.targetUserId ?? null,
                input.action.slice(0, 128),
                input.resourceType.slice(0, 64),
                input.resourceId ?? null,
                JSON.stringify(input.details ?? {}),
                (input.ipAddress ?? "").slice(0, 45) || null,
            ],
        );
    },
};
