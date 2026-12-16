import { queryOne, queryRows } from "../db";

/**
 * Reads for the admin Overview dashboard. Every window is a validated integer
 * number of days inlined into the SQL (no user text reaches these queries).
 * Days are UTC calendar days, returned as "YYYY-MM-DD".
 */

function days(n: number): number {
    return Math.max(1, Math.min(800, Math.trunc(n) || 1));
}

/** `column` falls within the last `n` UTC days, today included. */
function within(column: string, n: number): string {
    return `${column} >= UTC_DATE() - INTERVAL ${days(n) - 1} DAY`;
}

function dayKey(value: string | Date): string {
    return typeof value === "string"
        ? value.slice(0, 10)
        : value.toISOString().slice(0, 10);
}

export interface DayValue {
    day: string;
    value: number;
}

function toDayValues(
    rows: { day: string | Date; value: number | string | null }[],
): DayValue[] {
    return rows.map(r => ({ day: dayKey(r.day), value: Number(r.value ?? 0) }));
}

export interface NameCount {
    name: string;
    count: number;
}

function toNameCounts(
    rows: { name: string | null; count: number | string }[],
): NameCount[] {
    return rows.map(r => ({ name: r.name ?? "", count: Number(r.count) }));
}

/**
 * One row per member per day they did something: signed in (web or extension)
 * or the extension refreshed its token, which it does while VS Code is open.
 */
function activitySql(n: number): string {
    return `SELECT user_id, created_at FROM login_history
            WHERE status = 'success' AND user_id IS NOT NULL AND ${within("created_at", n)}
            UNION ALL
            SELECT user_id, created_at FROM extension_refresh_tokens
            WHERE ${within("created_at", n)}`;
}

const PAID_STATUSES = "('paid', 'succeeded')";

export const dashboardRepository = {
    async totalUsers() {
        const row = await queryOne<{ total: number }>(
            `SELECT COUNT(*) AS total FROM users`,
        );
        return Number(row?.total ?? 0);
    },

    /** Members created before the window, so a cumulative line can start at the right height. */
    async usersBefore(n: number) {
        const row = await queryOne<{ cnt: number }>(
            `SELECT COUNT(*) AS cnt FROM users WHERE created_at < UTC_DATE() - INTERVAL ${days(n) - 1} DAY`,
        );
        return Number(row?.cnt ?? 0);
    },

    async signupsDaily(n: number) {
        return toDayValues(
            await queryRows(
                `SELECT DATE(created_at) AS day, COUNT(*) AS value FROM users
                 WHERE ${within("created_at", n)} GROUP BY DATE(created_at)`,
            ),
        );
    },

    async activeDaily(n: number) {
        return toDayValues(
            await queryRows(
                `SELECT DATE(created_at) AS day, COUNT(DISTINCT user_id) AS value
                 FROM (${activitySql(n)}) a GROUP BY DATE(created_at)`,
            ),
        );
    },

    /** Distinct active members in the last n days and in the n days before that. */
    async activeUsers(n: number) {
        const d = days(n);
        const row = await queryOne<{
            cur: number;
            prev: number;
            d1: number;
            d7: number;
            d30: number;
        }>(
            `SELECT COUNT(DISTINCT CASE WHEN created_at >= UTC_DATE() - INTERVAL ${d - 1} DAY THEN user_id END) AS cur,
                    COUNT(DISTINCT CASE WHEN created_at < UTC_DATE() - INTERVAL ${d - 1} DAY THEN user_id END) AS prev,
                    COUNT(DISTINCT CASE WHEN created_at >= UTC_DATE() THEN user_id END) AS d1,
                    COUNT(DISTINCT CASE WHEN created_at >= UTC_DATE() - INTERVAL 6 DAY THEN user_id END) AS d7,
                    COUNT(DISTINCT CASE WHEN created_at >= UTC_DATE() - INTERVAL 29 DAY THEN user_id END) AS d30
             FROM (${activitySql(Math.max(d * 2, 30))}) a`,
        );
        return {
            current: Number(row?.cur ?? 0),
            previous: Number(row?.prev ?? 0),
            today: Number(row?.d1 ?? 0),
            week: Number(row?.d7 ?? 0),
            month: Number(row?.d30 ?? 0),
        };
    },

    /** Sign-ins and token refreshes by weekday (1 = Sunday) and UTC hour. */
    async activityHeatmap(n: number) {
        const rows = await queryRows<{
            dow: number;
            hour: number;
            cnt: number;
        }>(
            `SELECT DAYOFWEEK(created_at) AS dow, HOUR(created_at) AS hour, COUNT(*) AS cnt
             FROM (${activitySql(n)}) a GROUP BY DAYOFWEEK(created_at), HOUR(created_at)`,
        );
        return rows.map(r => ({
            dow: Number(r.dow),
            hour: Number(r.hour),
            count: Number(r.cnt),
        }));
    },

    /** Weekly sign-up cohorts and the weeks each member was active in. */
    async cohortInputs(weeks: number) {
        const n = weeks * 7;
        const [members, activity] = await Promise.all([
            queryRows<{ id: string; created_at: Date | string }>(
                `SELECT id, created_at FROM users WHERE ${within("created_at", n)}`,
            ),
            queryRows<{ user_id: string; day: Date | string }>(
                `SELECT DISTINCT user_id, DATE(created_at) AS day FROM (${activitySql(n)}) a`,
            ),
        ]);
        return {
            members: members.map(m => ({
                id: m.id,
                createdAt: new Date(m.created_at),
            })),
            activity: activity.map(a => ({
                userId: a.user_id,
                day: dayKey(a.day),
            })),
        };
    },

    async signInsDaily(n: number) {
        const rows = await queryRows<{
            day: string | Date;
            ok: number;
            failed: number;
        }>(
            `SELECT DATE(created_at) AS day, SUM(status = 'success') AS ok, SUM(status <> 'success') AS failed
             FROM login_history WHERE ${within("created_at", n)} GROUP BY DATE(created_at)`,
        );
        return rows.map(r => ({
            day: dayKey(r.day),
            ok: Number(r.ok ?? 0),
            failed: Number(r.failed ?? 0),
        }));
    },

    async signInBreakdown(n: number) {
        const [providers, surfaces, statuses] = await Promise.all([
            queryRows<{ name: string | null; count: number }>(
                `SELECT provider AS name, COUNT(*) AS count FROM login_history
                 WHERE status = 'success' AND ${within("created_at", n)}
                 GROUP BY provider ORDER BY count DESC`,
            ),
            queryRows<{ name: string | null; count: number }>(
                `SELECT surface AS name, COUNT(*) AS count FROM login_history
                 WHERE status = 'success' AND ${within("created_at", n)}
                 GROUP BY surface ORDER BY count DESC`,
            ),
            queryRows<{ name: string | null; count: number }>(
                `SELECT status AS name, COUNT(*) AS count FROM login_history
                 WHERE ${within("created_at", n)} GROUP BY status ORDER BY count DESC`,
            ),
        ]);
        return {
            providers: toNameCounts(providers),
            surfaces: toNameCounts(surfaces),
            statuses: toNameCounts(statuses),
        };
    },

    async devices() {
        const [summary, platforms, versions, uninstalls] = await Promise.all([
            queryOne<{
                active: number;
                seen7: number;
                added30: number;
                uninstalled30: number;
                uninstalled: number;
            }>(
                `SELECT SUM(is_active = 1 AND revoked_at IS NULL) AS active,
                        SUM(is_active = 1 AND revoked_at IS NULL
                            AND last_seen_at >= UTC_TIMESTAMP(6) - INTERVAL 7 DAY) AS seen7,
                        SUM(created_at >= UTC_TIMESTAMP(6) - INTERVAL 30 DAY) AS added30,
                        SUM(uninstalled_at >= UTC_TIMESTAMP(6) - INTERVAL 30 DAY) AS uninstalled30,
                        SUM(uninstalled_at IS NOT NULL) AS uninstalled
                 FROM extension_devices`,
            ),
            queryRows<{ name: string | null; count: number }>(
                `SELECT platform AS name, COUNT(*) AS count FROM extension_devices
                 WHERE is_active = 1 AND revoked_at IS NULL GROUP BY platform ORDER BY count DESC`,
            ),
            queryRows<{ name: string | null; count: number }>(
                `SELECT extension_version AS name, COUNT(*) AS count FROM extension_devices
                 WHERE is_active = 1 AND revoked_at IS NULL
                 GROUP BY extension_version ORDER BY count DESC LIMIT 8`,
            ),
            // Devices the extension reported as uninstalled (its vscode:uninstall hook).
            queryRows<{
                user_id: string;
                email: string;
                name: string | null;
                device_name: string | null;
                extension_version: string | null;
                uninstalled_at: Date;
            }>(
                `SELECT d.user_id, u.email, u.name, d.device_name, d.extension_version, d.uninstalled_at
                 FROM extension_devices d JOIN users u ON u.id = d.user_id
                 WHERE d.uninstalled_at IS NOT NULL
                 ORDER BY d.uninstalled_at DESC LIMIT 8`,
            ),
        ]);
        return {
            active: Number(summary?.active ?? 0),
            seenThisWeek: Number(summary?.seen7 ?? 0),
            addedThisMonth: Number(summary?.added30 ?? 0),
            uninstalledThisMonth: Number(summary?.uninstalled30 ?? 0),
            uninstalledTotal: Number(summary?.uninstalled ?? 0),
            recentUninstalls: uninstalls.map(r => ({
                userId: r.user_id,
                email: r.email,
                name: r.name,
                deviceName: r.device_name,
                version: r.extension_version,
                at: new Date(r.uninstalled_at).toISOString(),
            })),
            platforms: toNameCounts(platforms),
            versions: toNameCounts(versions),
        };
    },

    /** How far the members who signed up in the window got. */
    async funnel(n: number) {
        const row = await queryOne<{
            signed_up: number;
            terms: number;
            onboarded: number;
            device: number;
            paid: number;
        }>(
            `SELECT COUNT(*) AS signed_up,
                    SUM(u.terms_accepted_at IS NOT NULL) AS terms,
                    SUM(u.onboarding_completed = 1) AS onboarded,
                    SUM(EXISTS (SELECT 1 FROM extension_devices d WHERE d.user_id = u.id)) AS device,
                    SUM(EXISTS (
                        SELECT 1 FROM subscriptions s
                        INNER JOIN subscription_plans p ON p.id = s.plan_id
                        WHERE s.user_id = u.id AND s.status = 'active' AND p.price_cents > 0
                    )) AS paid
             FROM users u WHERE ${within("u.created_at", n)}`,
        );
        return {
            signedUp: Number(row?.signed_up ?? 0),
            terms: Number(row?.terms ?? 0),
            onboarded: Number(row?.onboarded ?? 0),
            device: Number(row?.device ?? 0),
            paid: Number(row?.paid ?? 0),
        };
    },

    /** Every subscription with the dates the MRR trend and churn need. */
    async subscriptionTimeline(n: number) {
        const rows = await queryRows<{
            status: string;
            created_at: Date | string;
            updated_at: Date | string;
            current_period_end: Date | string | null;
            price_cents: number;
            billing_interval: string | null;
            currency: string;
            code: string;
        }>(
            `SELECT s.status, s.created_at, s.updated_at, s.current_period_end,
                    p.price_cents, p.billing_interval, p.currency, p.code
             FROM subscriptions s
             INNER JOIN subscription_plans p ON p.id = s.plan_id
             WHERE s.status IN ('active', 'trialing', 'past_due', 'unpaid')
                OR s.updated_at >= UTC_DATE() - INTERVAL ${days(n) - 1} DAY`,
        );
        return rows.map(r => ({
            status: r.status,
            createdAt: new Date(r.created_at),
            updatedAt: new Date(r.updated_at),
            periodEnd: r.current_period_end
                ? new Date(r.current_period_end)
                : null,
            priceCents: Number(r.price_cents ?? 0),
            interval: r.billing_interval,
            currency: r.currency,
            code: r.code,
        }));
    },

    async subscriptionStatuses() {
        return toNameCounts(
            await queryRows(
                `SELECT status AS name, COUNT(*) AS count FROM subscriptions GROUP BY status ORDER BY count DESC`,
            ),
        );
    },

    /** Collected revenue per UTC day in the window, in each currency. */
    async revenueDaily(n: number) {
        const rows = await queryRows<{
            day: string | Date;
            currency: string;
            cents: number;
            cnt: number;
        }>(
            `SELECT DATE(COALESCE(paid_at, created_at)) AS day, currency, SUM(amount_cents) AS cents, COUNT(*) AS cnt
             FROM payments
             WHERE status IN ${PAID_STATUSES} AND ${within("COALESCE(paid_at, created_at)", n)}
             GROUP BY DATE(COALESCE(paid_at, created_at)), currency`,
        );
        return rows.map(r => ({
            day: dayKey(r.day),
            currency: r.currency,
            cents: Number(r.cents ?? 0),
            count: Number(r.cnt ?? 0),
        }));
    },

    async securityDaily(n: number) {
        const rows = await queryRows<{
            day: string | Date;
            severity: string;
            cnt: number;
        }>(
            `SELECT DATE(created_at) AS day, severity, COUNT(*) AS cnt FROM security_events
             WHERE ${within("created_at", n)} GROUP BY DATE(created_at), severity`,
        );
        return rows.map(r => ({
            day: dayKey(r.day),
            severity: r.severity,
            count: Number(r.cnt),
        }));
    },

    async topSecurityEvents(n: number) {
        return toNameCounts(
            await queryRows(
                `SELECT event_type AS name, COUNT(*) AS count FROM security_events
                 WHERE ${within("created_at", n)} GROUP BY event_type ORDER BY count DESC LIMIT 6`,
            ),
        );
    },

    async recentSignups(limit: number) {
        return queryRows<{
            id: string;
            email: string;
            name: string | null;
            avatar_url: string | null;
            photo_updated_at: Date | string | null;
            created_at: Date | string;
            onboarding_completed: number;
            plan_name: string | null;
        }>(
            `SELECT u.id, u.email, u.name, u.avatar_url, ph.updated_at AS photo_updated_at, u.created_at,
                    u.onboarding_completed,
                    (SELECT p.name FROM subscriptions s INNER JOIN subscription_plans p ON p.id = s.plan_id
                     WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) AS plan_name
             FROM users u LEFT JOIN user_photos ph ON ph.user_id = u.id
             ORDER BY u.created_at DESC LIMIT ${Math.max(1, Math.min(20, Math.trunc(limit)))}`,
        );
    },
};
