import { queryRows } from "../db";

/**
 * Everything the admin's member page shows about one account (memberService).
 * Lists are capped; the activity pages hold the full logs.
 */

export interface MemberDeviceRow {
    id: string;
    device_name: string;
    platform: string;
    extension_version: string;
    is_active: number | boolean;
    last_seen_at: Date;
    created_at: Date;
    revoked_at: Date | null;
    /** The extension's uninstall hook reported this device (migration 0017). */
    uninstalled_at: Date | null;
    last_ip: string | null;
    last_country: string | null;
    last_region: string | null;
    last_city: string | null;
    last_located_at: Date | null;
    /** The app the device last reported usage from (vscode | desktop), when it has. */
    client: string | null;
}

export interface MemberSignInRow {
    id: string;
    provider: string;
    surface: string;
    status: string;
    ip_address: string | null;
    user_agent: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    created_at: Date;
}

export const memberRepository = {
    async oauthProviders(userId: string) {
        return queryRows<{ provider: string; created_at: Date }>(
            "SELECT provider, created_at FROM oauth_accounts WHERE user_id = ? ORDER BY created_at ASC",
            [userId],
        );
    },

    async subscriptions(userId: string) {
        return queryRows<{
            id: string;
            plan_name: string;
            plan_code: string;
            price_cents: number;
            currency: string;
            billing_interval: string | null;
            status: string;
            created_at: Date;
            current_period_start: Date | null;
            current_period_end: Date | null;
            cancel_at_period_end: number | boolean;
            trial_end: Date | null;
            provider: string;
        }>(
            `SELECT s.id, p.name AS plan_name, p.code AS plan_code, p.price_cents, p.currency, p.billing_interval,
                    s.status, s.created_at, s.current_period_start, s.current_period_end, s.cancel_at_period_end, s.trial_end,
                    CASE WHEN s.paddle_subscription_id IS NOT NULL THEN 'paddle'
                         WHEN s.stripe_subscription_id IS NOT NULL THEN 'stripe'
                         ELSE 'portal' END AS provider
             FROM subscriptions s
             INNER JOIN subscription_plans p ON p.id = s.plan_id
             WHERE s.user_id = ?
             ORDER BY s.created_at DESC
             LIMIT 20`,
            [userId],
        );
    },

    async entitlementOverrides(userId: string) {
        return queryRows<{
            feature_key: string;
            is_enabled: number | boolean;
            updated_at: Date;
        }>(
            `SELECT feature_key, is_enabled, updated_at FROM user_entitlements
             WHERE user_id = ? AND source = 'admin_override' ORDER BY feature_key ASC`,
            [userId],
        );
    },

    async devices(userId: string) {
        return queryRows<MemberDeviceRow>(
            `SELECT d.id, d.device_name, d.platform, d.extension_version, d.is_active, d.last_seen_at, d.created_at,
                    d.revoked_at, d.uninstalled_at, d.last_ip, d.last_country, d.last_region, d.last_city,
                    d.last_located_at,
                    (SELECT us.client FROM usage_sessions us WHERE us.device_id = d.id
                     ORDER BY us.last_event_at DESC LIMIT 1) AS client
             FROM extension_devices d
             WHERE d.user_id = ?
             ORDER BY d.last_seen_at DESC
             LIMIT 25`,
            [userId],
        );
    },

    /**
     * App sign-ins (extension and desktop app): one row per refresh-token
     * family, which a sign-in starts and every token refresh continues.
     */
    async appSessions(userId: string) {
        return queryRows<{
            family_id: string;
            device_id: string | null;
            device_name: string | null;
            platform: string | null;
            signed_in_at: Date;
            last_refresh_at: Date;
            expires_at: Date;
            refreshes: number;
            live: number;
        }>(
            `SELECT t.family_id, t.device_id, d.device_name, d.platform,
                    MIN(t.created_at) AS signed_in_at, MAX(t.created_at) AS last_refresh_at,
                    MAX(t.expires_at) AS expires_at, COUNT(*) - 1 AS refreshes,
                    MAX(CASE WHEN t.revoked_at IS NULL AND t.expires_at > UTC_TIMESTAMP(6) THEN 1 ELSE 0 END) AS live
             FROM extension_refresh_tokens t
             LEFT JOIN extension_devices d ON d.id = t.device_id
             WHERE t.user_id = ?
             GROUP BY t.family_id, t.device_id, d.device_name, d.platform
             ORDER BY last_refresh_at DESC
             LIMIT 20`,
            [userId],
        );
    },

    async webSessions(userId: string) {
        return queryRows<{
            id: string;
            ip_address: string | null;
            user_agent: string | null;
            created_at: Date;
            last_seen_at: Date;
            expires_at: Date;
            revoked_at: Date | null;
        }>(
            `SELECT id, ip_address, user_agent, created_at, last_seen_at, expires_at, revoked_at
             FROM web_sessions WHERE user_id = ?
             ORDER BY last_seen_at DESC
             LIMIT 10`,
            [userId],
        );
    },

    async signIns(userId: string, limit: number) {
        const n = Math.max(1, Math.min(200, Math.trunc(limit) || 1));
        return queryRows<MemberSignInRow>(
            `SELECT id, provider, surface, status, ip_address, user_agent, country, region, city, created_at
             FROM login_history WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT ${n}`,
            [userId],
        );
    },

    /**
     * Successful sign-ins grouped by place. Rows saved without a place keep
     * their address (`ip_address`) so the service can look them up.
     */
    async signInPlaces(userId: string) {
        return queryRows<{
            country: string | null;
            region: string | null;
            city: string | null;
            ip_address: string | null;
            sign_ins: number;
            first_at: Date;
            last_at: Date;
        }>(
            `SELECT country, region, city, CASE WHEN country IS NULL THEN ip_address END AS ip_address,
                    COUNT(*) AS sign_ins, MIN(created_at) AS first_at, MAX(created_at) AS last_at
             FROM login_history
             WHERE user_id = ? AND status = 'success'
             GROUP BY country, region, city, CASE WHEN country IS NULL THEN ip_address END
             ORDER BY last_at DESC
             LIMIT 40`,
            [userId],
        );
    },

    /** The newest app session that has a place (usage batches; migration 0015). */
    async latestPlacedUsageSession(userId: string) {
        const rows = await queryRows<{
            client: string;
            app_version: string | null;
            country: string;
            region: string | null;
            city: string | null;
            last_event_at: Date;
        }>(
            `SELECT client, app_version, country, region, city, last_event_at FROM usage_sessions
             WHERE user_id = ? AND country IS NOT NULL
             ORDER BY last_event_at DESC
             LIMIT 1`,
            [userId],
        );
        return rows[0] ?? null;
    },

    /** What admins did to this account, and what this account did as an admin. */
    async auditEntries(userId: string) {
        return queryRows<{
            id: string;
            action: string;
            resource_type: string;
            resource_id: string | null;
            actor_user_id: string | null;
            target_user_id: string | null;
            actor_email: string | null;
            actor_name: string | null;
            ip_address: string | null;
            created_at: Date;
        }>(
            `SELECT a.id, a.action, a.resource_type, a.resource_id, a.actor_user_id, a.target_user_id,
                    actor.email AS actor_email, actor.name AS actor_name, a.ip_address, a.created_at
             FROM audit_logs a
             LEFT JOIN users actor ON actor.id = a.actor_user_id
             WHERE a.target_user_id = ? OR a.actor_user_id = ?
             ORDER BY a.created_at DESC
             LIMIT 20`,
            [userId, userId],
        );
    },

    async securityEvents(userId: string) {
        return queryRows<{
            id: string;
            event_type: string;
            severity: string;
            ip_address: string | null;
            request_path: string | null;
            created_at: Date;
        }>(
            `SELECT id, event_type, severity, ip_address, request_path, created_at
             FROM security_events WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 20`,
            [userId],
        );
    },
};
