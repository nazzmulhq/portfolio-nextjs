import { queryOne, queryRows } from "../db";

/**
 * Reads for the admin Activity pages (Audit logs, Sign-in history, Security
 * events). Every filter value arrives already allowlisted by the service;
 * free text is always a bound parameter, and hours/limits/offsets are
 * validated integers inlined (mysql2 rejects a numeric `LIMIT ?` on MySQL 8).
 */

function int(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, Math.trunc(value) || min));
}

function since(column: string, hours: number | null): string | null {
    return hours === null ? null : `${column} >= UTC_TIMESTAMP(6) - INTERVAL ${int(hours, 1, 24 * 366)} HOUR`;
}

function likeTerm(term: string): string {
    return `%${term.replace(/[\\%_]/g, c => `\\${c}`)}%`;
}

function whereClause(parts: (string | null)[]): string {
    const real = parts.filter((p): p is string => Boolean(p));
    return real.length ? `WHERE ${real.join(" AND ")}` : "";
}

export interface PageWindow {
    limit: number;
    offset: number;
}

/** One bar per UTC day, oldest first; `alert` is the part of `total` drawn in the warning colour. */
export interface DailyCount {
    day: string;
    total: number;
    alert: number;
}

async function daily(table: string, alertExpr: string, days: number, extraWhere: string | null = null): Promise<DailyCount[]> {
    const d = int(days, 1, 90);
    const rows = await queryRows<{ day: string | Date; total: number; alert: number }>(
        `SELECT DATE(created_at) AS day, COUNT(*) AS total, SUM(${alertExpr}) AS alert
         FROM ${table}
         ${whereClause([`created_at >= UTC_DATE() - INTERVAL ${d - 1} DAY`, extraWhere])}
         GROUP BY DATE(created_at)`,
    );
    const byDay = new Map(
        rows.map(r => [
            typeof r.day === "string" ? r.day.slice(0, 10) : r.day.toISOString().slice(0, 10),
            { total: Number(r.total), alert: Number(r.alert ?? 0) },
        ]),
    );
    const out: DailyCount[] = [];
    const today = new Date();
    for (let i = d - 1; i >= 0; i--) {
        const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
        const key = day.toISOString().slice(0, 10);
        out.push({ day: key, ...(byDay.get(key) ?? { total: 0, alert: 0 }) });
    }
    return out;
}

// ── Audit logs ──

/** SQL for each audit category; constants only, never user text. */
export const AUDIT_CATEGORY_SQL = {
    admin: "a.action LIKE 'ADMIN\\_%'",
    account: "(a.action LIKE 'ACCOUNT\\_%' OR a.action LIKE 'MFA\\_%' OR a.action LIKE 'ONBOARDING\\_%' OR a.action LIKE 'SUBSCRIPTION\\_%' OR a.action LIKE 'DEFAULT\\_PLAN\\_%')",
    security: "a.action LIKE 'SECURITY\\_%'",
} as const;
export type AuditCategory = keyof typeof AUDIT_CATEGORY_SQL;

export interface AuditFilters {
    hours: number | null;
    search: string;
    category: AuditCategory | null;
}

export interface AuditRow {
    id: string;
    actor_user_id: string | null;
    target_user_id: string | null;
    action: string;
    resource_type: string;
    resource_id: string | null;
    details_json: string | Record<string, unknown> | null;
    ip_address: string | null;
    created_at: Date | string;
    actor_email: string | null;
    actor_name: string | null;
    actor_avatar: string | null;
    actor_photo_at: Date | string | null;
    target_email: string | null;
    target_name: string | null;
}

function auditWhere(f: AuditFilters): { sql: string; params: unknown[] } {
    const term = f.search.trim();
    return {
        sql: whereClause([
            since("a.created_at", f.hours),
            f.category ? AUDIT_CATEGORY_SQL[f.category] : null,
            term
                ? "(a.action LIKE ? OR a.resource_type LIKE ? OR a.resource_id LIKE ? OR a.ip_address LIKE ? OR actor.email LIKE ? OR target.email LIKE ?)"
                : null,
        ]),
        params: term ? Array(6).fill(likeTerm(term)) : [],
    };
}

const AUDIT_FROM = `FROM audit_logs a
     LEFT JOIN users actor ON actor.id = a.actor_user_id
     LEFT JOIN users target ON target.id = a.target_user_id`;

// ── Sign-in history ──

export interface LoginFilters {
    hours: number | null;
    search: string;
    status: "success" | "failed" | null;
    surface: "web" | "vscode" | null;
}

export interface LoginRow {
    id: string;
    user_id: string | null;
    email: string | null;
    provider: string;
    surface: string;
    status: string;
    ip_address: string | null;
    user_agent: string | null;
    /** From the host's geolocation headers or the IP database (migrations 0015, 0016); null before them or without either. */
    country: string | null;
    region: string | null;
    city: string | null;
    created_at: Date | string;
    user_name: string | null;
    user_avatar: string | null;
    user_photo_at: Date | string | null;
}

function loginWhere(f: LoginFilters): { sql: string; params: unknown[] } {
    const term = f.search.trim();
    const params: unknown[] = [];
    if (f.surface) params.push(f.surface);
    if (term) params.push(...Array(3).fill(likeTerm(term)));
    return {
        sql: whereClause([
            since("l.created_at", f.hours),
            f.status === "success" ? "l.status = 'success'" : f.status === "failed" ? "l.status <> 'success'" : null,
            f.surface ? "l.surface = ?" : null,
            term ? "(l.email LIKE ? OR l.ip_address LIKE ? OR l.provider LIKE ?)" : null,
        ]),
        params,
    };
}

// ── Security events ──

export interface SecurityFilters {
    hours: number | null;
    search: string;
    severity: "low" | "medium" | "high" | "critical" | null;
}

export interface SecurityRow {
    id: string;
    event_type: string;
    severity: string;
    user_id: string | null;
    ip_address: string | null;
    user_agent: string | null;
    request_path: string | null;
    metadata_json: string | Record<string, unknown> | null;
    created_at: Date | string;
    user_email: string | null;
}

function securityWhere(f: SecurityFilters): { sql: string; params: unknown[] } {
    const term = f.search.trim();
    const params: unknown[] = [];
    if (f.severity) params.push(f.severity);
    if (term) params.push(...Array(4).fill(likeTerm(term)));
    return {
        sql: whereClause([
            since("s.created_at", f.hours),
            f.severity ? "s.severity = ?" : null,
            term ? "(s.event_type LIKE ? OR s.ip_address LIKE ? OR s.request_path LIKE ? OR u.email LIKE ?)" : null,
        ]),
        params,
    };
}

export const activityRepository = {
    async listAudit(f: AuditFilters, w: PageWindow) {
        const where = auditWhere(f);
        const [rows, count] = await Promise.all([
            queryRows<AuditRow>(
                `SELECT a.*, actor.email AS actor_email, actor.name AS actor_name, actor.avatar_url AS actor_avatar,
                        ap.updated_at AS actor_photo_at, target.email AS target_email, target.name AS target_name
                 ${AUDIT_FROM}
                 LEFT JOIN user_photos ap ON ap.user_id = a.actor_user_id
                 ${where.sql}
                 ORDER BY a.created_at DESC LIMIT ${int(w.limit, 1, 200)} OFFSET ${int(w.offset, 0, 1_000_000)}`,
                where.params,
            ),
            queryOne<{ n: number }>(`SELECT COUNT(*) AS n ${AUDIT_FROM} ${where.sql}`, where.params),
        ]);
        return { rows, total: Number(count?.n ?? 0) };
    },

    async auditStats(hours: number | null) {
        const row = await queryOne<{ total: number; admin: number; security: number; actors: number }>(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(${AUDIT_CATEGORY_SQL.admin}), 0) AS admin,
                    COALESCE(SUM(${AUDIT_CATEGORY_SQL.security}), 0) AS security,
                    COUNT(DISTINCT a.actor_user_id) AS actors
             FROM audit_logs a ${whereClause([since("a.created_at", hours)])}`,
        );
        return {
            total: Number(row?.total ?? 0),
            admin: Number(row?.admin ?? 0),
            security: Number(row?.security ?? 0),
            actors: Number(row?.actors ?? 0),
        };
    },

    auditDaily(days: number) {
        return daily("audit_logs", "action LIKE 'SECURITY\\_%'", days);
    },

    async listLogins(f: LoginFilters, w: PageWindow) {
        const where = loginWhere(f);
        const [rows, count] = await Promise.all([
            queryRows<LoginRow>(
                `SELECT l.*, u.name AS user_name, u.avatar_url AS user_avatar, p.updated_at AS user_photo_at
                 FROM login_history l
                 LEFT JOIN users u ON u.id = l.user_id
                 LEFT JOIN user_photos p ON p.user_id = l.user_id
                 ${where.sql}
                 ORDER BY l.created_at DESC LIMIT ${int(w.limit, 1, 200)} OFFSET ${int(w.offset, 0, 1_000_000)}`,
                where.params,
            ),
            queryOne<{ n: number }>(`SELECT COUNT(*) AS n FROM login_history l ${where.sql}`, where.params),
        ]);
        return { rows, total: Number(count?.n ?? 0) };
    },

    async loginStats(hours: number | null) {
        const row = await queryOne<{ total: number; failed: number; users: number; vscode: number }>(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(status <> 'success'), 0) AS failed,
                    COUNT(DISTINCT user_id) AS users,
                    COALESCE(SUM(surface = 'vscode'), 0) AS vscode
             FROM login_history ${whereClause([since("created_at", hours)])}`,
        );
        return {
            total: Number(row?.total ?? 0),
            failed: Number(row?.failed ?? 0),
            users: Number(row?.users ?? 0),
            vscode: Number(row?.vscode ?? 0),
        };
    },

    loginDaily(days: number) {
        return daily("login_history", "status <> 'success'", days);
    },

    async listSecurity(f: SecurityFilters, w: PageWindow) {
        const where = securityWhere(f);
        const [rows, count] = await Promise.all([
            queryRows<SecurityRow>(
                `SELECT s.*, u.email AS user_email
                 FROM security_events s
                 LEFT JOIN users u ON u.id = s.user_id
                 ${where.sql}
                 ORDER BY s.created_at DESC LIMIT ${int(w.limit, 1, 200)} OFFSET ${int(w.offset, 0, 1_000_000)}`,
                where.params,
            ),
            queryOne<{ n: number }>(
                `SELECT COUNT(*) AS n FROM security_events s LEFT JOIN users u ON u.id = s.user_id ${where.sql}`,
                where.params,
            ),
        ]);
        return { rows, total: Number(count?.n ?? 0) };
    },

    async securityStats(hours: number | null) {
        const rows = await queryRows<{ severity: string; n: number }>(
            `SELECT severity, COUNT(*) AS n FROM security_events
             ${whereClause([since("created_at", hours)])}
             GROUP BY severity`,
        );
        const by = Object.fromEntries(rows.map(r => [r.severity, Number(r.n)]));
        const ips = await queryOne<{ n: number }>(
            `SELECT COUNT(DISTINCT ip_address) AS n FROM security_events ${whereClause([since("created_at", hours)])}`,
        );
        return {
            critical: by.critical ?? 0,
            high: by.high ?? 0,
            medium: by.medium ?? 0,
            low: by.low ?? 0,
            ips: Number(ips?.n ?? 0),
        };
    },

    securityDaily(days: number) {
        return daily("security_events", "severity IN ('high', 'critical')", days);
    },
};
