import { DEFAULT_USER_PREFERENCES } from "../catalog";
import { FieldEncryptor, randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, withTransaction, type QueryExecutor } from "../db";
import { normalizeEmail } from "../sanitize";
import { parseJsonCol, toBool, toIso, type SafeUserDto, type UserRow } from "./types";

async function loadRbacForUser(
    userId: string,
    executor?: QueryExecutor,
): Promise<{ roles: string[]; permissions: string[] }> {
    const run = executor
        ? <T>(sql: string, p: unknown[]) => executor.queryRows<T>(sql, p)
        : <T>(sql: string, p: unknown[]) => queryRows<T>(sql, p);

    const roleRows = await run<{ code: string }>(
        `SELECT r.code
         FROM roles r
         INNER JOIN user_roles ur ON ur.role_id = r.id
         WHERE ur.user_id = ?`,
        [userId],
    );
    const permRows = await run<{ code: string }>(
        `SELECT DISTINCT p.code
         FROM permissions p
         INNER JOIN role_permissions rp ON rp.permission_id = p.id
         INNER JOIN user_roles ur ON ur.role_id = rp.role_id
         WHERE ur.user_id = ?`,
        [userId],
    );

    return {
        roles: roleRows.map(r => r.code),
        permissions: permRows.map(p => p.code),
    };
}

export async function toSafeUserDto(
    row: UserRow,
    executor?: QueryExecutor,
): Promise<SafeUserDto> {
    const rbac = await loadRbacForUser(row.id, executor);
    const meta = parseJsonCol<Record<string, unknown>>(row.onboarding_meta_json, {});
    return {
        id: row.id,
        email: row.email,
        name: row.name,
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
    const row = await queryOne<UserRow>(`SELECT * FROM users WHERE id = ?`, [userId]);
    if (!row) return null;
    return toSafeUserDto(row);
}

export async function findUserByEmail(email: string): Promise<SafeUserDto | null> {
    const row = await queryOne<UserRow>(`SELECT * FROM users WHERE email = ?`, [
        normalizeEmail(email),
    ]);
    if (!row) return null;
    return toSafeUserDto(row);
}

export async function ensureUserDefaults(tx: QueryExecutor, userId: string): Promise<void> {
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
}

export async function resolveOrCreatePasswordlessUser(input: {
    email: string;
    suggestedName?: string | null;
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const email = normalizeEmail(input.email);

    return withTransaction(async tx => {
        const existing = await tx.queryRows<UserRow>(
            `SELECT * FROM users WHERE email = ? FOR UPDATE`,
            [email],
        );
        if (existing.length > 0) {
            const row = existing[0];
            if (!toBool(row.is_verified)) {
                await tx.executeSql(
                    `UPDATE users SET is_verified = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
                    [row.id],
                );
                row.is_verified = 1;
            }
            await ensureUserDefaults(tx, row.id);
            const dto = await toSafeUserDto(row, tx);
            return { user: dto, isNew: !dto.onboardingCompleted };
        }

        const userId = randomUuid();
        await tx.executeSql(
            `INSERT INTO users
             (id, email, name, designation, onboarding_meta_json, terms_accepted_at, terms_version, onboarding_completed, is_active, is_verified, mfa_enabled, created_at, updated_at)
             VALUES (?, ?, ?, NULL, NULL, NULL, NULL, FALSE, TRUE, TRUE, FALSE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [userId, email, input.suggestedName?.trim().slice(0, 100) || null],
        );
        await ensureUserDefaults(tx, userId);

        const created = await tx.queryRows<UserRow>(`SELECT * FROM users WHERE id = ?`, [userId]);
        const dto = await toSafeUserDto(created[0], tx);
        return { user: dto, isNew: true };
    });
}

export async function resolveOrCreateOAuthUser(input: {
    provider: "google" | "github";
    providerUserId: string;
    verifiedEmail: string;
    displayName?: string | null;
    oauthTokenPayload?: string | null;
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const email = normalizeEmail(input.verifiedEmail);
    const encryptor = new FieldEncryptor();

    return withTransaction(async tx => {
        const linked = await tx.queryRows<{ user_id: string }>(
            `SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_user_id = ?`,
            [input.provider, input.providerUserId],
        );

        let userId: string;
        let isNew = false;

        if (linked.length > 0) {
            userId = linked[0].user_id;
        } else {
            // Safe Account Linking: match ONLY against verified email
            const byEmail = await tx.queryRows<UserRow>(
                `SELECT * FROM users WHERE email = ? FOR UPDATE`,
                [email],
            );
            if (byEmail.length > 0) {
                userId = byEmail[0].id;
                if (!toBool(byEmail[0].is_verified)) {
                    await tx.executeSql(
                        `UPDATE users SET is_verified = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
                        [userId],
                    );
                }
            } else {
                userId = randomUuid();
                isNew = true;
                await tx.executeSql(
                    `INSERT INTO users
                     (id, email, name, designation, onboarding_meta_json, terms_accepted_at, terms_version, onboarding_completed, is_active, is_verified, mfa_enabled, created_at, updated_at)
                     VALUES (?, ?, ?, NULL, NULL, NULL, NULL, FALSE, TRUE, TRUE, FALSE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                    [userId, email, input.displayName?.trim().slice(0, 100) || null],
                );
            }

            const encryptedTokens = input.oauthTokenPayload
                ? encryptor.encrypt(input.oauthTokenPayload, userId)
                : null;

            await tx.executeSql(
                `INSERT INTO oauth_accounts
                 (id, user_id, provider, provider_user_id, provider_email, encrypted_tokens, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                [randomUuid(), userId, input.provider, input.providerUserId, email, encryptedTokens],
            );
        }

        await ensureUserDefaults(tx, userId);
        const rows = await tx.queryRows<UserRow>(`SELECT * FROM users WHERE id = ?`, [userId]);
        const dto = await toSafeUserDto(rows[0], tx);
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
}
