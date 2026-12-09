import { dashboardRepository, type DayValue } from "../repositories/dashboardRepository";
import { getBillingOverview } from "./adminService";
import { resolveAvatarUrl } from "./userService";
import { toBool } from "./types";

/**
 * The admin Overview dashboard: growth, engagement, revenue, sign-in, device,
 * funnel, retention and security figures for one time range, bucketed so each
 * chart has a sensible number of bars (days, weeks or months).
 */

export const DASHBOARD_RANGES = [
    { id: "7d", label: "7 days", days: 7, bucket: "day" },
    { id: "30d", label: "30 days", days: 30, bucket: "day" },
    { id: "90d", label: "90 days", days: 91, bucket: "week" },
    { id: "12m", label: "12 months", days: 365, bucket: "month" },
] as const;

export type DashboardRangeId = (typeof DASHBOARD_RANGES)[number]["id"];
type Range = (typeof DASHBOARD_RANGES)[number];

export function parseDashboardRange(value: string | undefined): Range {
    return DASHBOARD_RANGES.find(r => r.id === value) ?? DASHBOARD_RANGES[1];
}

const COHORT_WEEKS = 8;
const DAY_MS = 86_400_000;

export interface Bucket {
    key: string;
    /** First UTC day in the bucket (inclusive). */
    start: Date;
    /** First UTC day after the bucket. */
    end: Date;
    label: string;
    /** Longer label for tooltips. */
    title: string;
    /** UTC days in the bucket that fall in the range. */
    days: number;
}

function utcDay(d: Date): Date {
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function isoDay(d: Date): string {
    return d.toISOString().slice(0, 10);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDay(d: Date): string {
    return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** The range's buckets, oldest first; the last one ends tomorrow (today included). */
function buildBuckets(range: Range, now = new Date()): Bucket[] {
    const tomorrow = new Date(utcDay(now).getTime() + DAY_MS);
    const first = new Date(tomorrow.getTime() - range.days * DAY_MS);
    const out: Bucket[] = [];
    if (range.bucket === "day") {
        for (let t = first.getTime(); t < tomorrow.getTime(); t += DAY_MS) {
            const start = new Date(t);
            out.push({
                key: isoDay(start),
                start,
                end: new Date(t + DAY_MS),
                label: shortDay(start),
                title: shortDay(start),
                days: 1,
            });
        }
    } else if (range.bucket === "week") {
        for (let t = first.getTime(); t < tomorrow.getTime(); t += 7 * DAY_MS) {
            const start = new Date(t);
            const end = new Date(Math.min(t + 7 * DAY_MS, tomorrow.getTime()));
            out.push({
                key: isoDay(start),
                start,
                end,
                label: shortDay(start),
                title: `Week of ${shortDay(start)}`,
                days: Math.round((end.getTime() - t) / DAY_MS),
            });
        }
    } else {
        let y = first.getUTCFullYear();
        let m = first.getUTCMonth();
        while (Date.UTC(y, m, 1) < tomorrow.getTime()) {
            const monthStart = new Date(Date.UTC(y, m, 1));
            const start = monthStart < first ? first : monthStart;
            const next = new Date(Date.UTC(y, m + 1, 1));
            const end = next > tomorrow ? tomorrow : next;
            out.push({
                key: `${y}-${String(m + 1).padStart(2, "0")}`,
                start,
                end,
                label: MONTHS[m],
                title: `${MONTHS[m]} ${y}`,
                days: Math.round((end.getTime() - start.getTime()) / DAY_MS),
            });
            m += 1;
            if (m === 12) {
                m = 0;
                y += 1;
            }
        }
    }
    return out;
}

function bucketIndex(buckets: Bucket[], day: string): number {
    const t = Date.parse(`${day}T00:00:00Z`);
    return buckets.findIndex(b => t >= b.start.getTime() && t < b.end.getTime());
}

function sumInto(buckets: Bucket[], rows: DayValue[]): number[] {
    const out = buckets.map(() => 0);
    for (const r of rows) {
        const i = bucketIndex(buckets, r.day);
        if (i >= 0) out[i] += r.value;
    }
    return out;
}

function sumSince(rows: DayValue[], from: Date, to?: Date): number {
    return rows
        .filter(r => {
            const t = Date.parse(`${r.day}T00:00:00Z`);
            return t >= from.getTime() && (!to || t < to.getTime());
        })
        .reduce((n, r) => n + r.value, 0);
}

function monthlyCents(priceCents: number, interval: string | null): number {
    return interval === "year" ? Math.round(priceCents / 12) : priceCents;
}

const LIVE = new Set(["active", "trialing", "past_due", "unpaid"]);

type Sub = Awaited<ReturnType<typeof dashboardRepository.subscriptionTimeline>>[number];

/**
 * When a subscription stopped counting: never for a live one; for a cancelled
 * or expired one, the last time its row changed (the table keeps no status
 * history, so this is an estimate).
 */
function endedAt(s: Sub): Date | null {
    return LIVE.has(s.status) ? null : s.updatedAt;
}

/** Paying MRR at instant t: active paid subscriptions only (trials and past due excluded). */
function mrrAt(subs: Sub[], t: Date, currency: string, now: Date): number {
    let cents = 0;
    for (const s of subs) {
        if (s.priceCents <= 0 || s.currency !== currency) continue;
        if (s.createdAt > t) continue;
        const end = endedAt(s);
        if (end && end <= t) continue;
        // At "now", a still-live row counts only if it is active; in the past we can't tell trial from paid.
        if (t >= now && s.status !== "active") continue;
        if (s.status === "trialing") continue;
        cents += monthlyCents(s.priceCents, s.interval);
    }
    return cents;
}

function delta(current: number, previous: number): number | null {
    if (previous === 0) return current === 0 ? 0 : null;
    return (current - previous) / previous;
}

export async function getDashboard(rangeId: string | undefined) {
    const range = parseDashboardRange(rangeId);
    const now = new Date();
    const buckets = buildBuckets(range, now);
    const rangeStart = buckets[0].start;
    const prevStart = new Date(rangeStart.getTime() - range.days * DAY_MS);
    const n = range.days;

    const [
        totalUsers,
        usersBefore,
        signups,
        activeDaily,
        active,
        heatmapRows,
        cohortInputs,
        signIns,
        signInBreakdown,
        devices,
        funnel,
        subs,
        statuses,
        revenueRows,
        securityRows,
        topSecurity,
        recent,
        billing,
    ] = await Promise.all([
        dashboardRepository.totalUsers(),
        dashboardRepository.usersBefore(n),
        dashboardRepository.signupsDaily(n * 2),
        dashboardRepository.activeDaily(n),
        dashboardRepository.activeUsers(n),
        dashboardRepository.activityHeatmap(n),
        dashboardRepository.cohortInputs(COHORT_WEEKS),
        dashboardRepository.signInsDaily(n),
        dashboardRepository.signInBreakdown(n),
        dashboardRepository.devices(),
        dashboardRepository.funnel(n),
        dashboardRepository.subscriptionTimeline(n * 2),
        dashboardRepository.subscriptionStatuses(),
        dashboardRepository.revenueDaily(n * 2),
        dashboardRepository.securityDaily(n),
        dashboardRepository.topSecurityEvents(n),
        dashboardRepository.recentSignups(6),
        getBillingOverview(),
    ]);

    const currency = billing.currency;

    // ── Growth ──
    const newPerBucket = sumInto(buckets, signups);
    let running = usersBefore;
    const cumulative = newPerBucket.map(v => (running += v));
    const newThisRange = sumSince(signups, rangeStart);
    const newPrevRange = sumSince(signups, prevStart, rangeStart);

    // ── Engagement ──
    const activeSum = sumInto(buckets, activeDaily);
    const avgActive = activeSum.map((v, i) => (buckets[i].days ? v / buckets[i].days : 0));
    const heatmap = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
    for (const r of heatmapRows) {
        // DAYOFWEEK: 1 = Sunday … 7 = Saturday; rows here run Monday … Sunday.
        const row = (r.dow + 5) % 7;
        if (row >= 0 && row < 7 && r.hour >= 0 && r.hour < 24) heatmap[row][r.hour] += r.count;
    }

    // ── Retention cohorts (weeks since sign-up) ──
    const today = utcDay(now);
    const cohortStart = new Date(today.getTime() - (COHORT_WEEKS * 7 - 1) * DAY_MS);
    const activeDays = new Map<string, Set<number>>();
    for (const a of cohortInputs.activity) {
        const set = activeDays.get(a.userId) ?? new Set<number>();
        set.add(Date.parse(`${a.day}T00:00:00Z`));
        activeDays.set(a.userId, set);
    }
    const cohorts = Array.from({ length: COHORT_WEEKS }, (_, w) => {
        const start = new Date(cohortStart.getTime() + w * 7 * DAY_MS);
        const end = new Date(start.getTime() + 7 * DAY_MS);
        const members = cohortInputs.members.filter(m => m.createdAt >= start && m.createdAt < end);
        const weeksAvailable = Math.floor((today.getTime() - start.getTime()) / (7 * DAY_MS)) + 1;
        const retention = Array.from({ length: Math.min(weeksAvailable, COHORT_WEEKS - w) }, (_, k) => {
            if (!members.length) return null;
            let kept = 0;
            for (const m of members) {
                const joined = utcDay(m.createdAt).getTime();
                const from = joined + k * 7 * DAY_MS;
                const to = from + 7 * DAY_MS;
                const set = activeDays.get(m.id);
                if (set && [...set].some(t => t >= from && t < to)) kept += 1;
            }
            return kept / members.length;
        });
        return { label: `Week of ${shortDay(start)}`, size: members.length, retention };
    });

    // ── Revenue ──
    const mainRevenue = revenueRows.filter(r => r.currency === currency).map(r => ({ day: r.day, value: r.cents }));
    const revenuePerBucket = sumInto(buckets, mainRevenue);
    const revenueThis = sumSince(mainRevenue, rangeStart);
    const revenuePrev = sumSince(mainRevenue, prevStart, rangeStart);
    const paymentsThis = revenueRows
        .filter(r => r.currency === currency && Date.parse(`${r.day}T00:00:00Z`) >= rangeStart.getTime())
        .reduce((s, r) => s + r.count, 0);

    const mrrTrend = buckets.map(b => mrrAt(subs, b.end > now ? now : new Date(b.end.getTime() - 1), currency, now));
    const mrrStart = mrrAt(subs, new Date(rangeStart.getTime() - 1), currency, now);
    const movements = buckets.map(b => {
        let added = 0;
        let churned = 0;
        for (const s of subs) {
            if (s.priceCents <= 0 || s.currency !== currency) continue;
            const m = monthlyCents(s.priceCents, s.interval);
            if (s.createdAt >= b.start && s.createdAt < b.end && s.status !== "trialing") added += m;
            const end = endedAt(s);
            if (end && end >= b.start && end < b.end) churned += m;
        }
        return { added, churned };
    });
    const churnedSubs = subs.filter(s => {
        const end = endedAt(s);
        return s.priceCents > 0 && end && end >= rangeStart;
    }).length;
    const paidAtStart = subs.filter(s => {
        const end = endedAt(s);
        return s.priceCents > 0 && s.status !== "trialing" && s.createdAt < rangeStart && (!end || end >= rangeStart);
    }).length;

    // ── Sign-ins ──
    const okPerBucket = sumInto(buckets, signIns.map(r => ({ day: r.day, value: r.ok })));
    const failedPerBucket = sumInto(buckets, signIns.map(r => ({ day: r.day, value: r.failed })));
    const signInTotal = okPerBucket.reduce((a, b) => a + b, 0) + failedPerBucket.reduce((a, b) => a + b, 0);
    const signInFailed = failedPerBucket.reduce((a, b) => a + b, 0);

    // ── Security ──
    const severities = ["critical", "high", "medium", "low"] as const;
    const securityPerBucket = severities.map(sev =>
        sumInto(
            buckets,
            securityRows.filter(r => r.severity === sev).map(r => ({ day: r.day, value: r.count })),
        ),
    );
    const securityTotals = Object.fromEntries(
        severities.map((sev, i) => [sev, securityPerBucket[i].reduce((a, b) => a + b, 0)]),
    ) as Record<(typeof severities)[number], number>;

    return {
        range,
        ranges: DASHBOARD_RANGES,
        buckets: buckets.map(b => ({ key: b.key, label: b.label, title: b.title })),
        currency,
        kpis: {
            members: {
                total: totalUsers,
                newThisRange,
                newPrevRange,
                change: delta(newThisRange, newPrevRange),
                spark: cumulative,
            },
            active: {
                current: active.current,
                previous: active.previous,
                change: delta(active.current, active.previous),
                spark: avgActive,
                dau: active.today,
                wau: active.week,
                mau: active.month,
                stickiness: active.month ? active.today / active.month : null,
            },
            mrr: {
                cents: billing.mrrCents,
                startCents: mrrStart,
                change: delta(billing.mrrCents, mrrStart),
                spark: mrrTrend,
                paidUsers: billing.paidUsers,
                arpuCents: billing.paidUsers ? Math.round(billing.mrrCents / billing.paidUsers) : 0,
            },
            revenue: {
                cents: revenueThis,
                previousCents: revenuePrev,
                change: delta(revenueThis, revenuePrev),
                spark: revenuePerBucket,
                payments: paymentsThis,
            },
            churn: {
                count: churnedSubs,
                rate: paidAtStart ? churnedSubs / paidAtStart : null,
            },
            trial: billing.trial,
            pastDue: billing.pastDue,
            devices: { active: devices.active, seenThisWeek: devices.seenThisWeek },
        },
        growth: { newPerBucket, cumulative },
        engagement: { avgActive, heatmap },
        cohorts,
        revenue: { perBucket: revenuePerBucket, mrrTrend, movements },
        plans: billing.plans,
        otherCurrencies: billing.otherCurrencies,
        statuses,
        signIns: {
            ok: okPerBucket,
            failed: failedPerBucket,
            total: signInTotal,
            failedTotal: signInFailed,
            successRate: signInTotal ? (signInTotal - signInFailed) / signInTotal : null,
            ...signInBreakdown,
        },
        devices,
        funnel,
        security: { perBucket: securityPerBucket, totals: securityTotals, top: topSecurity },
        recent: recent.map(r => ({
            id: r.id,
            email: r.email,
            name: r.name,
            avatarUrl: resolveAvatarUrl(r.id, r.photo_updated_at, r.avatar_url),
            createdAt: new Date(r.created_at).toISOString(),
            onboarded: toBool(r.onboarding_completed),
            plan: r.plan_name,
        })),
    };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;
