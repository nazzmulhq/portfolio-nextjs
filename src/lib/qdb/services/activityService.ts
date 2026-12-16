import { withPlaces } from "../geoip";
import { activityRepository } from "../repositories";
import type { AuditCategory, DailyCount } from "../repositories/activityRepository";
import { resolveAvatarUrl } from "./userService";

/** Rows per page on the Activity pages. */
export const ACTIVITY_PAGE_SIZE = 50;
/** Days in the bar chart above each Activity table. */
export const ACTIVITY_CHART_DAYS = 14;

export const ACTIVITY_RANGES = [
    { id: "24h", label: "24 hours", hours: 24 },
    { id: "7d", label: "7 days", hours: 24 * 7 },
    { id: "30d", label: "30 days", hours: 24 * 30 },
    { id: "all", label: "All time", hours: null },
] as const;
export type ActivityRangeId = (typeof ACTIVITY_RANGES)[number]["id"];

export const AUDIT_CATEGORIES: { id: AuditCategory; label: string }[] = [
    { id: "admin", label: "Admin actions" },
    { id: "account", label: "Account & billing" },
    { id: "security", label: "Security" },
];

export const SEVERITIES = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

function pick<T extends string>(raw: string | undefined, allowed: readonly T[]): T | null {
    return raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

/** Turns raw query-string values into allowlisted filters; anything unknown falls back to the default. */
export function parseActivityQuery(raw: {
    range?: string;
    q?: string;
    page?: string;
    category?: string;
    status?: string;
    surface?: string;
    severity?: string;
}) {
    const range = ACTIVITY_RANGES.find(r => r.id === raw.range) ?? ACTIVITY_RANGES[2];
    const page = Math.max(1, Math.min(10_000, Number.parseInt(raw.page ?? "1", 10) || 1));
    return {
        range: range.id as ActivityRangeId,
        hours: range.hours as number | null,
        q: (raw.q ?? "").trim().slice(0, 100),
        page,
        category: pick(raw.category, AUDIT_CATEGORIES.map(c => c.id)),
        status: pick(raw.status, ["success", "failed"] as const),
        surface: pick(raw.surface, ["web", "vscode"] as const),
        severity: pick(raw.severity, SEVERITIES),
    };
}
export type ActivityQuery = ReturnType<typeof parseActivityQuery>;

function paged<T>(rows: T[], total: number, page: number) {
    const pageCount = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));
    return { items: rows, total, page: Math.min(page, pageCount), pageCount };
}

function windowFor(page: number) {
    return { limit: ACTIVITY_PAGE_SIZE, offset: (page - 1) * ACTIVITY_PAGE_SIZE };
}

export async function getAuditActivity(q: ActivityQuery) {
    const [list, stats, chart] = await Promise.all([
        activityRepository.listAudit({ hours: q.hours, search: q.q, category: q.category }, windowFor(q.page)),
        activityRepository.auditStats(q.hours),
        activityRepository.auditDaily(ACTIVITY_CHART_DAYS),
    ]);
    const items = list.rows.map(r => ({
        ...r,
        actorAvatarUrl: r.actor_user_id ? resolveAvatarUrl(r.actor_user_id, r.actor_photo_at, r.actor_avatar) : null,
    }));
    return { ...paged(items, list.total, q.page), stats, chart };
}

export async function getLoginActivity(q: ActivityQuery) {
    const [list, stats, chart] = await Promise.all([
        activityRepository.listLogins({ hours: q.hours, search: q.q, status: q.status, surface: q.surface }, windowFor(q.page)),
        activityRepository.loginStats(q.hours),
        activityRepository.loginDaily(ACTIVITY_CHART_DAYS),
    ]);
    // Rows from before 0015/0016, or from a host without geo headers, get their place from the address.
    const items = (await withPlaces(list.rows)).map(r => ({
        ...r,
        avatarUrl: r.user_id ? resolveAvatarUrl(r.user_id, r.user_photo_at, r.user_avatar) : null,
    }));
    return { ...paged(items, list.total, q.page), stats, chart };
}

export async function getSecurityActivity(q: ActivityQuery) {
    const [list, stats, chart] = await Promise.all([
        activityRepository.listSecurity({ hours: q.hours, search: q.q, severity: q.severity }, windowFor(q.page)),
        activityRepository.securityStats(q.hours),
        activityRepository.securityDaily(ACTIVITY_CHART_DAYS),
    ]);
    return { ...paged(list.rows, list.total, q.page), stats, chart };
}

export type { DailyCount };
