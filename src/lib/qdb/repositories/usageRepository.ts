import { executeSql, queryOne, queryRows, withTransaction } from "../db";
import { randomUuid } from "../crypto";

/**
 * Feature usage sent by the extension and desktop app (migration 0015):
 * one `usage_sessions` row per app run and its `usage_events` in order. Ids
 * and kinds arrive allowlisted by usageService; days, limits and offsets are
 * validated integers inlined (mysql2 rejects a numeric `LIMIT ?` on MySQL 8).
 */

function int(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, Math.trunc(value) || min));
}

function sinceDays(column: string, days: number): string {
    return `${column} >= UTC_TIMESTAMP(3) - INTERVAL ${int(days, 1, 3660)} DAY`;
}

export interface UsageEventInput {
    seq: number;
    kind: "tool" | "action" | "command";
    feature: string;
    at: Date;
    durationMs: number | null;
}

export interface UsageSessionRow {
    id: string;
    user_id: string;
    client: string;
    app_version: string | null;
    os: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    started_at: Date;
    last_event_at: Date;
    active_ms: number;
    event_count: number;
}

export interface UsageEventRow {
    session_id: string;
    seq: number;
    kind: string;
    feature: string;
    at: Date;
    duration_ms: number | null;
}

export interface FeatureTotalRow {
    kind: string;
    feature: string;
    uses: number;
    members: number;
    total_ms: number;
    last_at: Date;
}

export const usageRepository = {
    /** Record a batch: the session row (created on its first batch) and its events, deduplicated by seq. */
    async recordBatch(input: {
        userId: string;
        deviceId: string | null;
        clientSession: string;
        client: string;
        appVersion: string | null;
        os: string | null;
        country: string | null;
        region: string | null;
        city: string | null;
        startedAt: Date;
        events: UsageEventInput[];
    }): Promise<{ sessionId: string; inserted: number }> {
        return withTransaction(async tx => {
            await tx.executeSql(
                `INSERT INTO usage_sessions
                    (id, user_id, device_id, client_session, client, app_version, os, country, region, city, started_at, last_event_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    device_id = COALESCE(VALUES(device_id), device_id),
                    app_version = COALESCE(VALUES(app_version), app_version),
                    region = IF(VALUES(country) IS NULL, region, VALUES(region)),
                    city = IF(VALUES(country) IS NULL, city, VALUES(city)),
                    country = COALESCE(VALUES(country), country)`,
                [
                    randomUuid(),
                    input.userId,
                    input.deviceId,
                    input.clientSession,
                    input.client,
                    input.appVersion,
                    input.os,
                    input.country,
                    input.region,
                    input.city,
                    input.startedAt,
                    input.startedAt,
                ],
            );
            const row = (
                await tx.queryRows<{ id: string }>(
                    "SELECT id FROM usage_sessions WHERE user_id = ? AND client_session = ? FOR UPDATE",
                    [input.userId, input.clientSession],
                )
            )[0];
            if (!row) throw new Error("usage session missing after upsert");
            let inserted = 0;
            if (input.events.length) {
                const placeholders = input.events
                    .map(() => "(?, ?, ?, ?, ?, ?, ?)")
                    .join(", ");
                const params = input.events.flatMap(e => [
                    row.id,
                    input.userId,
                    e.seq,
                    e.kind,
                    e.feature,
                    e.at,
                    e.durationMs,
                ]);
                // A batch the client re-sends after a lost answer adds nothing twice.
                const res = await tx.executeSql(
                    `INSERT IGNORE INTO usage_events (session_id, user_id, seq, kind, feature, at, duration_ms)
                     VALUES ${placeholders}`,
                    params,
                );
                inserted = res.affectedRows;
            }
            // Totals are recounted, so retries and out-of-order batches stay right.
            await tx.executeSql(
                `UPDATE usage_sessions us
                 JOIN (SELECT COUNT(*) AS n,
                              COALESCE(SUM(CASE WHEN kind = 'tool' THEN duration_ms ELSE 0 END), 0) AS ms,
                              MAX(at) AS last_at, MIN(at) AS first_at
                       FROM usage_events WHERE session_id = ?) e
                 SET us.event_count = e.n, us.active_ms = e.ms,
                     us.last_event_at = GREATEST(us.last_event_at, COALESCE(e.last_at, us.last_event_at)),
                     us.started_at = LEAST(us.started_at, COALESCE(e.first_at, us.started_at))
                 WHERE us.id = ?`,
                [row.id, row.id],
            );
            return { sessionId: row.id, inserted };
        });
    },

    async deleteOlderThan(days: number): Promise<number> {
        const res = await executeSql(
            `DELETE FROM usage_sessions WHERE last_event_at < UTC_TIMESTAMP(3) - INTERVAL ${int(days, 1, 3660)} DAY`,
        );
        return res.affectedRows;
    },

    // ── Admin reads ─────────────────────────────────────────────────────────

    async totals(days: number) {
        return queryOne<{
            members: number;
            sessions: number;
            active_ms: number;
            events: number;
        }>(
            `SELECT COUNT(DISTINCT user_id) AS members, COUNT(*) AS sessions,
                    COALESCE(SUM(active_ms), 0) AS active_ms, COALESCE(SUM(event_count), 0) AS events
             FROM usage_sessions WHERE ${sinceDays("started_at", days)}`,
        );
    },

    /** Distinct members active per UTC day, oldest first. */
    async dailyMembers(days: number) {
        return queryRows<{ day: string; members: number; sessions: number }>(
            `SELECT DATE_FORMAT(started_at, '%Y-%m-%d') AS day, COUNT(DISTINCT user_id) AS members, COUNT(*) AS sessions
             FROM usage_sessions WHERE ${sinceDays("started_at", days)}
             GROUP BY day ORDER BY day`,
        );
    },

    /** Uses, members and time per tool, action or command; `userId` narrows to one member. */
    async featureTotals(days: number, userId: string | null = null) {
        return queryRows<FeatureTotalRow>(
            `SELECT kind, feature, COUNT(*) AS uses, COUNT(DISTINCT user_id) AS members,
                    COALESCE(SUM(duration_ms), 0) AS total_ms, MAX(at) AS last_at
             FROM usage_events
             WHERE ${sinceDays("at", days)} ${userId ? "AND user_id = ?" : ""}
             GROUP BY kind, feature
             ORDER BY total_ms DESC, uses DESC`,
            userId ? [userId] : [],
        );
    },

    /** One member's tools: visits, time in front, days and sessions used, first and last use. */
    async memberTools(userId: string, days: number) {
        return queryRows<{
            feature: string;
            visits: number;
            total_ms: number;
            days_used: number;
            sessions: number;
            first_at: Date;
            last_at: Date;
        }>(
            `SELECT feature, COUNT(*) AS visits, COALESCE(SUM(duration_ms), 0) AS total_ms,
                    COUNT(DISTINCT DATE(at)) AS days_used, COUNT(DISTINCT session_id) AS sessions,
                    MIN(at) AS first_at, MAX(at) AS last_at
             FROM usage_events
             WHERE kind = 'tool' AND user_id = ? AND ${sinceDays("at", days)}
             GROUP BY feature
             ORDER BY total_ms DESC, visits DESC
             LIMIT 200`,
            [userId],
        );
    },

    /**
     * One member's actions and commands, each counted under the tool that was
     * in front when it ran: the session's latest tool visit before it (by
     * at, seq). Events before any tool visit count under no tool.
     */
    async memberStepsByTool(userId: string, days: number) {
        return queryRows<{
            tool: string;
            kind: string;
            feature: string;
            n: number;
        }>(
            `SELECT g.tool, x.kind, x.feature, COUNT(*) AS n
             FROM (
                 SELECT session_id, kind, feature,
                        SUM(kind = 'tool') OVER (PARTITION BY session_id ORDER BY at, seq
                                                 ROWS UNBOUNDED PRECEDING) AS grp
                 FROM usage_events
                 WHERE user_id = ? AND ${sinceDays("at", days)}
             ) x
             JOIN (
                 SELECT session_id, feature AS tool,
                        ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY at, seq) AS grp
                 FROM usage_events
                 WHERE kind = 'tool' AND user_id = ? AND ${sinceDays("at", days)}
             ) g ON g.session_id = x.session_id AND g.grp = x.grp
             WHERE x.kind IN ('action', 'command')
             GROUP BY g.tool, x.kind, x.feature
             ORDER BY n DESC
             LIMIT 2000`,
            [userId, userId],
        );
    },

    /** Which tool members went to next, counted over consecutive tool visits in a session. */
    async toolTransitions(days: number, limit: number) {
        return queryRows<{
            from_feature: string;
            to_feature: string;
            n: number;
        }>(
            `SELECT from_feature, to_feature, COUNT(*) AS n FROM (
                 SELECT feature AS to_feature,
                        LAG(feature) OVER (PARTITION BY session_id ORDER BY at, seq) AS from_feature
                 FROM usage_events
                 WHERE kind = 'tool' AND ${sinceDays("at", days)}
             ) t
             WHERE from_feature IS NOT NULL AND from_feature <> to_feature
             GROUP BY from_feature, to_feature
             ORDER BY n DESC
             LIMIT ${int(limit, 1, 100)}`,
        );
    },

    async countries(days: number) {
        return queryRows<{
            country: string | null;
            members: number;
            sessions: number;
            active_ms: number;
        }>(
            `SELECT country, COUNT(DISTINCT user_id) AS members, COUNT(*) AS sessions, COALESCE(SUM(active_ms), 0) AS active_ms
             FROM usage_sessions WHERE ${sinceDays("started_at", days)}
             GROUP BY country ORDER BY members DESC, sessions DESC`,
        );
    },

    async clients(days: number) {
        return queryRows<{ client: string; members: number; sessions: number }>(
            `SELECT client, COUNT(DISTINCT user_id) AS members, COUNT(*) AS sessions
             FROM usage_sessions WHERE ${sinceDays("started_at", days)}
             GROUP BY client ORDER BY sessions DESC`,
        );
    },

    /** Members ranked by time in the app over the range. */
    async topMembers(days: number, limit: number) {
        return queryRows<{
            user_id: string;
            email: string;
            name: string | null;
            sessions: number;
            active_ms: number;
            events: number;
            last_at: Date;
            country: string | null;
        }>(
            `SELECT us.user_id, u.email, u.name, COUNT(*) AS sessions, COALESCE(SUM(us.active_ms), 0) AS active_ms,
                    COALESCE(SUM(us.event_count), 0) AS events, MAX(us.last_event_at) AS last_at,
                    SUBSTRING_INDEX(GROUP_CONCAT(us.country ORDER BY us.last_event_at DESC SEPARATOR ','), ',', 1) AS country
             FROM usage_sessions us INNER JOIN users u ON u.id = us.user_id
             WHERE ${sinceDays("us.started_at", days)}
             GROUP BY us.user_id, u.email, u.name
             ORDER BY active_ms DESC
             LIMIT ${int(limit, 1, 200)}`,
        );
    },

    async sessionsForUser(userId: string, days: number, limit: number) {
        return queryRows<UsageSessionRow>(
            `SELECT id, user_id, client, app_version, os, country, region, city, started_at, last_event_at, active_ms, event_count
             FROM usage_sessions
             WHERE user_id = ? AND ${sinceDays("started_at", days)}
             ORDER BY started_at DESC
             LIMIT ${int(limit, 1, 200)}`,
            [userId],
        );
    },

    async eventsForSessions(sessionIds: string[]) {
        if (!sessionIds.length) return [];
        return queryRows<UsageEventRow>(
            `SELECT session_id, seq, kind, feature, at, duration_ms
             FROM usage_events WHERE session_id IN (${sessionIds.map(() => "?").join(", ")})
             ORDER BY session_id, at, seq
             LIMIT 20000`,
            sessionIds,
        );
    },

    /** Sign-ins and places for one member, from login_history and usage sessions. */
    async memberSummary(userId: string) {
        const [signIns, places, firstLast] = await Promise.all([
            queryOne<{
                total: number;
                last_30d: number;
                last_at: Date | null;
                failed: number;
            }>(
                `SELECT SUM(status = 'success') AS total,
                        SUM(status = 'success' AND created_at >= UTC_TIMESTAMP(6) - INTERVAL 30 DAY) AS last_30d,
                        MAX(CASE WHEN status = 'success' THEN created_at END) AS last_at,
                        SUM(status <> 'success') AS failed
                 FROM login_history WHERE user_id = ?`,
                [userId],
            ),
            queryRows<{
                country: string | null;
                city: string | null;
                seen: number;
                last_at: Date;
            }>(
                `SELECT country, city, COUNT(*) AS seen, MAX(at) AS last_at FROM (
                     SELECT country, city, created_at AS at FROM login_history WHERE user_id = ? AND country IS NOT NULL
                     UNION ALL
                     SELECT country, city, last_event_at AS at FROM usage_sessions WHERE user_id = ? AND country IS NOT NULL
                 ) p
                 GROUP BY country, city ORDER BY last_at DESC LIMIT 20`,
                [userId, userId],
            ),
            queryOne<{
                first_at: Date | null;
                last_at: Date | null;
                sessions: number;
                active_ms: number;
            }>(
                `SELECT MIN(started_at) AS first_at, MAX(last_event_at) AS last_at, COUNT(*) AS sessions,
                        COALESCE(SUM(active_ms), 0) AS active_ms
                 FROM usage_sessions WHERE user_id = ?`,
                [userId],
            ),
        ]);
        return { signIns, places, firstLast };
    },

    /** Successful sign-ins per country over the range (login_history; country recorded since 0015). */
    async signInCountries(days: number) {
        return queryRows<{
            country: string | null;
            sign_ins: number;
            members: number;
        }>(
            `SELECT country, COUNT(*) AS sign_ins, COUNT(DISTINCT user_id) AS members
             FROM login_history
             WHERE status = 'success' AND ${sinceDays("created_at", days)}
             GROUP BY country ORDER BY sign_ins DESC`,
        );
    },

    async signInTotals(days: number) {
        return queryOne<{ sign_ins: number; members: number }>(
            `SELECT COUNT(*) AS sign_ins, COUNT(DISTINCT user_id) AS members
             FROM login_history WHERE status = 'success' AND ${sinceDays("created_at", days)}`,
        );
    },

    async findMember(userId: string) {
        return queryOne<{
            id: string;
            email: string;
            name: string | null;
            created_at: Date;
        }>("SELECT id, email, name, created_at FROM users WHERE id = ?", [
            userId,
        ]);
    },
};
