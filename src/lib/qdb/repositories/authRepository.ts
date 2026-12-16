import { executeSql, queryOne, queryRows, type QueryExecutor } from "../db";
import type { DeviceLocation } from "../geo";
import type { UserRow } from "../services/types";

interface RefreshTokenLockRow {
    id: string;
    user_id: string;
    device_id: string;
    family_id: string;
    expires_at: Date | string;
    used_at: Date | string | null;
    revoked_at: Date | string | null;
    superseded_at: Date | string | null;
}

interface RefreshTokenChildRow {
    id: string;
    used_at: Date | string | null;
    revoked_at: Date | string | null;
    superseded_at: Date | string | null;
}

export const authRepository = {
    // ── Web Sessions ──
    async revokeWebSessionByHash(sessionHash: string): Promise<void> {
        await executeSql(
            `UPDATE web_sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE session_hash = ? AND revoked_at IS NULL`,
            [sessionHash],
        );
    },

    async insertWebSession(input: {
        id: string;
        userId: string;
        sessionHash: string;
        csrfToken: string;
        ipAddress: string | null;
        userAgent: string | null;
        ttlSeconds: number;
    }): Promise<void> {
        await executeSql(
            `INSERT INTO web_sessions
             (id, user_id, session_hash, csrf_token, mfa_verified_at, ip_address, user_agent, expires_at, last_seen_at, revoked_at, created_at)
             VALUES (?, ?, ?, ?, NULL, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), UTC_TIMESTAMP(6), NULL, UTC_TIMESTAMP(6))`,
            [
                input.id,
                input.userId,
                input.sessionHash,
                input.csrfToken,
                input.ipAddress,
                input.userAgent,
                input.ttlSeconds,
            ],
        );
    },

    /** Session + owning user in one round trip (hot path for every portal request). */
    async findActiveWebSessionWithUser(
        sessionHash: string,
    ): Promise<(UserRow & { ws_id: string; ws_csrf_token: string; ws_mfa_verified_at: Date | string | null; ws_last_seen_at: Date | string }) | null> {
        return queryOne(
            `SELECT u.*, ws.id AS ws_id, ws.csrf_token AS ws_csrf_token,
                    ws.mfa_verified_at AS ws_mfa_verified_at, ws.last_seen_at AS ws_last_seen_at
             FROM web_sessions ws
             INNER JOIN users u ON u.id = ws.user_id
             WHERE ws.session_hash = ? AND ws.revoked_at IS NULL AND ws.expires_at > UTC_TIMESTAMP(6)`,
            [sessionHash],
        );
    },

    async touchWebSession(sessionId: string): Promise<void> {
        await executeSql(`UPDATE web_sessions SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ?`, [
            sessionId,
        ]);
    },

    async markWebSessionMfaVerified(sessionId: string): Promise<void> {
        await executeSql(
            `UPDATE web_sessions SET mfa_verified_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [sessionId],
        );
    },

    async revokeWebSessionByIdForUser(sessionId: string, userId: string): Promise<boolean> {
        const res = await executeSql(
            `UPDATE web_sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
            [sessionId, userId],
        );
        return res.affectedRows === 1;
    },

    // ── Magic Links ──
    async insertMagicLink(
        input: {
            id: string;
            email: string;
            tokenHash: string;
            extAuthTxId: string | null;
            ttlSeconds: number;
            ipAddress: string;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO magic_login_tokens
             (id, email, token_hash, ext_auth_tx_id, expires_at, used_at, ip_address, created_at)
             VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, ?, UTC_TIMESTAMP(6))`,
            [
                input.id,
                input.email,
                input.tokenHash,
                input.extAuthTxId,
                input.ttlSeconds,
                input.ipAddress,
            ],
        );
    },

    async hasValidMagicLink(tokenHash: string): Promise<boolean> {
        const row = await queryOne<{ id: string }>(
            `SELECT id FROM magic_login_tokens
             WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
            [tokenHash],
        );
        return Boolean(row);
    },

    async claimMagicLinkAtomic(
        tokenHash: string,
        tx: QueryExecutor,
    ): Promise<{ email: string; ext_auth_tx_id: string | null } | null> {
        const res = await tx.executeSql(
            `UPDATE magic_login_tokens
             SET used_at = UTC_TIMESTAMP(6)
             WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
            [tokenHash],
        );
        if (res.affectedRows !== 1) return null;
        const rows = await tx.queryRows<{ email: string; ext_auth_tx_id: string | null }>(
            `SELECT email, ext_auth_tx_id FROM magic_login_tokens WHERE token_hash = ?`,
            [tokenHash],
        );
        return rows[0] ?? null;
    },

    // ── Extension OAuth Transactions & Codes ──
    async insertExtensionAuthRequest(
        input: {
            txId: string;
            clientId: string;
            redirectUri: string;
            codeChallenge: string;
            state: string;
            launchTokenHash: string;
            launchTtlSeconds: number;
            txTtlSeconds: number;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO extension_authorization_requests
             (id, client_id, redirect_uri, code_challenge, code_challenge_method, state, launch_token_hash, launch_expires_at, launch_used_at, tx_expires_at, user_id, created_at)
             VALUES (?, ?, ?, ?, 'S256', ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, UTC_TIMESTAMP(6))`,
            [
                input.txId,
                input.clientId,
                input.redirectUri,
                input.codeChallenge,
                input.state,
                input.launchTokenHash,
                input.launchTtlSeconds,
                input.txTtlSeconds,
            ],
        );
    },

    async claimLaunchTokenAtomic(
        txId: string,
        tokenHash: string,
        tx: QueryExecutor,
    ): Promise<boolean> {
        const res = await tx.executeSql(
            `UPDATE extension_authorization_requests
             SET launch_used_at = UTC_TIMESTAMP(6)
             WHERE id = ?
               AND launch_token_hash = ?
               AND launch_used_at IS NULL
               AND launch_expires_at > UTC_TIMESTAMP(6)
               AND tx_expires_at > UTC_TIMESTAMP(6)`,
            [txId, tokenHash],
        );
        return res.affectedRows === 1;
    },

    async claimLaunchTokenByHashAtomic(
        tokenHash: string,
        tx: QueryExecutor,
    ): Promise<string | null> {
        const res = await tx.executeSql(
            `UPDATE extension_authorization_requests
             SET launch_used_at = UTC_TIMESTAMP(6)
             WHERE launch_token_hash = ?
               AND launch_used_at IS NULL
               AND launch_expires_at > UTC_TIMESTAMP(6)
               AND tx_expires_at > UTC_TIMESTAMP(6)`,
            [tokenHash],
        );
        if (res.affectedRows !== 1) return null;
        const rows = await tx.queryRows<{ id: string }>(
            `SELECT id FROM extension_authorization_requests WHERE launch_token_hash = ?`,
            [tokenHash],
        );
        return rows[0]?.id ?? null;
    },

    async findActiveAuthTxForUpdate(txId: string, tx: QueryExecutor) {
        const rows = await tx.queryRows<{
            id: string;
            client_id: string;
            redirect_uri: string;
            code_challenge: string;
            state: string;
        }>(
            `SELECT id, client_id, redirect_uri, code_challenge, state
             FROM extension_authorization_requests
             WHERE id = ? AND tx_expires_at > UTC_TIMESTAMP(6)
             FOR UPDATE`,
            [txId],
        );
        return rows[0] ?? null;
    },

    async bindUserToAuthTxAndInsertCode(
        input: {
            codeId: string;
            txId: string;
            userId: string;
            codeHash: string;
            clientId: string;
            redirectUri: string;
            codeChallenge: string;
            ttlSeconds: number;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE extension_authorization_requests SET user_id = ? WHERE id = ?`,
            [input.userId, input.txId],
        );
        await tx.executeSql(
            `INSERT INTO extension_authorization_codes
             (id, tx_id, user_id, code_hash, client_id, redirect_uri, code_challenge, expires_at, used_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, UTC_TIMESTAMP(6))`,
            [
                input.codeId,
                input.txId,
                input.userId,
                input.codeHash,
                input.clientId,
                input.redirectUri,
                input.codeChallenge,
                input.ttlSeconds,
            ],
        );
    },

    async claimAuthorizationCodeAtomic(codeHash: string, tx: QueryExecutor) {
        const res = await tx.executeSql(
            `UPDATE extension_authorization_codes
             SET used_at = UTC_TIMESTAMP(6)
             WHERE code_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
            [codeHash],
        );
        if (res.affectedRows !== 1) return null;
        const rows = await tx.queryRows<{
            id: string;
            user_id: string;
            client_id: string;
            redirect_uri: string;
            code_challenge: string;
        }>(
            `SELECT id, user_id, client_id, redirect_uri, code_challenge
             FROM extension_authorization_codes
             WHERE code_hash = ?`,
            [codeHash],
        );
        return rows[0] ?? null;
    },

    // ── Devices & Refresh Tokens ──
    async findDeviceByFingerprintForUpdate(
        userId: string,
        fpHash: string,
        tx: QueryExecutor,
    ): Promise<{ id: string } | null> {
        const rows = await tx.queryRows<{ id: string }>(
            `SELECT id FROM extension_devices
             WHERE user_id = ? AND device_fingerprint_hash = ?
             FOR UPDATE`,
            [userId, fpHash],
        );
        return rows[0] ?? null;
    },

    async countActiveDevices(userId: string, tx: QueryExecutor): Promise<number> {
        const rows = await tx.queryRows<{ cnt: number }>(
            `SELECT COUNT(*) AS cnt FROM extension_devices WHERE user_id = ? AND is_active = TRUE`,
            [userId],
        );
        return Number(rows[0]?.cnt ?? 0);
    },

    async reactivateDevice(
        input: {
            deviceId: string;
            deviceName: string;
            platform: string;
            extensionVersion: string;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE extension_devices
             SET device_name = ?, platform = ?, extension_version = ?,
                 is_active = TRUE, revoked_at = NULL, uninstalled_at = NULL, last_seen_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.deviceName, input.platform, input.extensionVersion, input.deviceId],
        );
    },

    async insertDevice(
        input: {
            id: string;
            userId: string;
            deviceName: string;
            platform: string;
            extensionVersion: string;
            fpHash: string;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO extension_devices
             (id, user_id, device_name, platform, extension_version, device_fingerprint_hash, is_active, last_seen_at, created_at, revoked_at)
             VALUES (?, ?, ?, ?, ?, ?, TRUE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), NULL)`,
            [
                input.id,
                input.userId,
                input.deviceName,
                input.platform,
                input.extensionVersion,
                input.fpHash,
            ],
        );
    },

    async insertRefreshToken(
        input: {
            id: string;
            userId: string;
            deviceId: string;
            tokenHash: string;
            familyId: string;
            parentTokenId: string | null;
            ttlSeconds: number;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO extension_refresh_tokens
             (id, user_id, device_id, token_hash, family_id, parent_token_id, expires_at, used_at, revoked_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? SECOND), NULL, NULL, UTC_TIMESTAMP(6))`,
            [
                input.id,
                input.userId,
                input.deviceId,
                input.tokenHash,
                input.familyId,
                input.parentTokenId,
                input.ttlSeconds,
            ],
        );
    },

    async findRefreshTokenForUpdate(
        tokenHash: string,
        tx: QueryExecutor,
    ): Promise<RefreshTokenLockRow | null> {
        const rows = await tx.queryRows<RefreshTokenLockRow>(
            `SELECT id, user_id, device_id, family_id, expires_at, used_at, revoked_at, superseded_at
             FROM extension_refresh_tokens
             WHERE token_hash = ?
             FOR UPDATE`,
            [tokenHash],
        );
        return rows[0] ?? null;
    },

    /** The tokens issued in exchange for this one (more than one only after lost answers). */
    async findChildRefreshTokensForUpdate(
        parentTokenId: string,
        tx: QueryExecutor,
    ): Promise<RefreshTokenChildRow[]> {
        return tx.queryRows<RefreshTokenChildRow>(
            `SELECT id, used_at, revoked_at, superseded_at
             FROM extension_refresh_tokens
             WHERE parent_token_id = ?
             FOR UPDATE`,
            [parentTokenId],
        );
    },

    /**
     * Retire the unused tokens issued in exchange for this one, because their
     * answer never reached the editor: superseded and revoked, so presenting
     * one later reads as a replay.
     */
    async supersedeChildRefreshTokens(parentTokenId: string, tx: QueryExecutor): Promise<number> {
        const res = await tx.executeSql(
            `UPDATE extension_refresh_tokens
             SET superseded_at = UTC_TIMESTAMP(6), revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(6))
             WHERE parent_token_id = ? AND used_at IS NULL AND superseded_at IS NULL`,
            [parentTokenId],
        );
        return res.affectedRows;
    },

    async touchExtensionDevice(deviceId: string, tx: QueryExecutor): Promise<void> {
        await tx.executeSql(`UPDATE extension_devices SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ?`, [
            deviceId,
        ]);
    },

    async revokeRefreshFamily(familyId: string, tx?: QueryExecutor): Promise<void> {
        const sql = `UPDATE extension_refresh_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE family_id = ? AND revoked_at IS NULL`;
        if (tx) {
            await tx.executeSql(sql, [familyId]);
            return;
        }
        await executeSql(sql, [familyId]);
    },

    async markRefreshTokenUsedAndTouchDevice(
        tokenId: string,
        deviceId: string,
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE extension_refresh_tokens SET used_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [tokenId],
        );
        await tx.executeSql(`UPDATE extension_devices SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ?`, [
            deviceId,
        ]);
    },

    async findDeviceForUser(deviceId: string, userId: string, tx?: QueryExecutor) {
        const sql = `SELECT id, device_name, platform, extension_version, is_active, last_seen_at, created_at, revoked_at
                     FROM extension_devices WHERE id = ? AND user_id = ?`;
        if (tx) {
            const rows = await tx.queryRows<{
                id: string;
                device_name: string;
                platform: string;
                extension_version: string;
                is_active: number | boolean;
                last_seen_at: Date | string;
                created_at: Date | string;
                revoked_at: Date | string | null;
            }>(sql, [deviceId, userId]);
            return rows[0] ?? null;
        }
        return queryOne<{
            id: string;
            device_name: string;
            platform: string;
            extension_version: string;
            is_active: number | boolean;
            last_seen_at: Date | string;
            created_at: Date | string;
            revoked_at: Date | string | null;
        }>(sql, [deviceId, userId]);
    },

    /** Marks the device seen now and, with `location`, records where from (migration 0016). */
    async touchDeviceLastSeen(deviceId: string, userId: string, location?: DeviceLocation): Promise<void> {
        if (!location) {
            await executeSql(
                `UPDATE extension_devices SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ? AND user_id = ?`,
                [deviceId, userId],
            );
            return;
        }
        // A renewal without a place (private address, no database) keeps the last known place.
        await executeSql(
            `UPDATE extension_devices
             SET last_seen_at = UTC_TIMESTAMP(6),
                 last_ip = ?,
                 last_country = COALESCE(?, last_country),
                 last_region = IF(? IS NULL, last_region, ?),
                 last_city = IF(? IS NULL, last_city, ?),
                 last_located_at = IF(? IS NULL, last_located_at, UTC_TIMESTAMP(6))
             WHERE id = ? AND user_id = ?`,
            [
                (location.ip ?? "").slice(0, 45) || null,
                location.country,
                location.country,
                (location.region ?? "").slice(0, 96) || null,
                location.country,
                (location.city ?? "").slice(0, 96) || null,
                location.country,
                deviceId,
                userId,
            ],
        );
    },

    async isJwtRevoked(jti: string): Promise<boolean> {
        const row = await queryOne<{ jti: string }>(
            `SELECT jti FROM token_revocation_list WHERE jti = ?`,
            [jti],
        );
        return Boolean(row);
    },

    async revokeJwt(jti: string, userId: string): Promise<void> {
        await executeSql(
            `INSERT IGNORE INTO token_revocation_list (jti, user_id, expires_at, created_at)
             VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE), UTC_TIMESTAMP(6))`,
            [jti, userId],
        );
    },

    async hasActiveFamilySession(familyId: string, userId: string): Promise<boolean> {
        const row = await queryOne<{ id: string }>(
            `SELECT id FROM extension_refresh_tokens
             WHERE family_id = ? AND user_id = ? AND revoked_at IS NULL
             LIMIT 1`,
            [familyId, userId],
        );
        return Boolean(row);
    },

    async revokeDeviceAndTokens(deviceId: string, userId: string, tx: QueryExecutor): Promise<boolean> {
        const res = await tx.executeSql(
            `UPDATE extension_devices SET is_active = FALSE, revoked_at = UTC_TIMESTAMP(6)
             WHERE id = ? AND user_id = ?`,
            [deviceId, userId],
        );
        if (res.affectedRows !== 1) return false;
        await tx.executeSql(
            `UPDATE extension_refresh_tokens SET revoked_at = UTC_TIMESTAMP(6)
             WHERE device_id = ? AND user_id = ? AND revoked_at IS NULL`,
            [deviceId, userId],
        );
        return true;
    },

    /**
     * The extension was uninstalled from this device: sign it out and note
     * when. Returns the device's member, or null when there is no such device
     * or it was already marked.
     */
    async markDeviceUninstalled(
        deviceId: string,
        clientVersion: string | null,
        tx: QueryExecutor,
    ): Promise<{ userId: string; deviceName: string } | null> {
        const rows = await tx.queryRows<{ user_id: string; device_name: string }>(
            `SELECT user_id, device_name FROM extension_devices
             WHERE id = ? AND uninstalled_at IS NULL FOR UPDATE`,
            [deviceId],
        );
        const row = rows[0];
        if (!row) return null;
        await tx.executeSql(
            `UPDATE extension_devices
             SET uninstalled_at = UTC_TIMESTAMP(6), is_active = FALSE,
                 revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(6)),
                 extension_version = COALESCE(?, extension_version)
             WHERE id = ?`,
            [clientVersion || null, deviceId],
        );
        await tx.executeSql(
            `UPDATE extension_refresh_tokens SET revoked_at = UTC_TIMESTAMP(6)
             WHERE device_id = ? AND revoked_at IS NULL`,
            [deviceId],
        );
        return { userId: row.user_id, deviceName: row.device_name };
    },

    async revokeAllForUser(userId: string, tx: QueryExecutor): Promise<void> {
        await tx.executeSql(
            `UPDATE web_sessions SET revoked_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND revoked_at IS NULL`,
            [userId],
        );
        await tx.executeSql(
            `UPDATE extension_devices SET is_active = FALSE, revoked_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND is_active = TRUE`,
            [userId],
        );
        await tx.executeSql(
            `UPDATE extension_refresh_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE user_id = ? AND revoked_at IS NULL`,
            [userId],
        );
    },

};
