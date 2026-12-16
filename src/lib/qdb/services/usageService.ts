import type { z } from "zod";
import type { RequestGeo } from "../geo";
import { qdbLogger } from "../logger";
import {
    usageRepository,
    type UsageEventInput,
    type UsageEventRow,
} from "../repositories";
import type { usageEventsSchema } from "../sanitize";
import {
    USAGE_MAX_AGE_MS,
    USAGE_MAX_SKEW_MS,
    USAGE_MAX_VISIT_MS,
    USAGE_RETENTION_DAYS,
    usageLabel,
} from "../usage";
import { getPlatformPolicy } from "./platformPolicyService";
import type { ExtensionAuthContext } from "./types";

/**
 * Feature usage: the extension and desktop app send which tools members keep
 * in front, for how long, and which actions and commands they run (ids and
 * times only, see usage.ts), while the policy's "Collect feature usage" is on
 * and VS Code's telemetry setting allows it. Admins read it on Feature usage.
 */

export const USAGE_RANGES = [
    { id: "7d", label: "7 days", days: 7 },
    { id: "30d", label: "30 days", days: 30 },
    { id: "90d", label: "90 days", days: 90 },
    { id: "180d", label: "180 days", days: USAGE_RETENTION_DAYS },
] as const;
export type UsageRangeId = (typeof USAGE_RANGES)[number]["id"];

export function parseUsageRange(
    raw: string | undefined,
): (typeof USAGE_RANGES)[number] {
    return USAGE_RANGES.find(r => r.id === raw) ?? USAGE_RANGES[1];
}

const PRUNE_EVERY_MS = 60 * 60 * 1000;
const globalForUsage = globalThis as unknown as { __qdbUsagePrunedAt?: number };

function pruneOccasionally(now: number): void {
    if (now - (globalForUsage.__qdbUsagePrunedAt ?? 0) < PRUNE_EVERY_MS) return;
    globalForUsage.__qdbUsagePrunedAt = now;
    usageRepository.deleteOlderThan(USAGE_RETENTION_DAYS).catch(error => {
        qdbLogger.error("usage_prune_failed", {
            message: error instanceof Error ? error.message : String(error),
        });
    });
}

export type UsageBatch = z.infer<typeof usageEventsSchema>;

export async function recordUsageBatch(input: {
    ctx: ExtensionAuthContext;
    batch: UsageBatch;
    geo: RequestGeo;
    now?: number;
}): Promise<{ tracking: boolean; accepted: number }> {
    const policy = await getPlatformPolicy();
    if (!policy.usageTracking) return { tracking: false, accepted: 0 };

    const now = input.now ?? Date.now();
    const earliest = now - USAGE_MAX_AGE_MS;
    const latest = now + USAGE_MAX_SKEW_MS;
    const seen = new Set<number>();
    const events: UsageEventInput[] = [];
    for (const e of input.batch.events) {
        if (e.at < earliest || e.at > latest || seen.has(e.seq)) continue;
        seen.add(e.seq);
        events.push({
            seq: e.seq,
            kind: e.kind,
            feature: e.id,
            at: new Date(Math.min(e.at, now)),
            // Only a tool visit has a length; one left open for hours counts as the cap.
            durationMs:
                e.kind === "tool"
                    ? Math.min(e.ms ?? 0, USAGE_MAX_VISIT_MS)
                    : null,
        });
    }

    const s = input.batch.session;
    const firstAt = events.reduce(
        (min, e) => Math.min(min, e.at.getTime()),
        now,
    );
    const startedAt =
        s.started_at >= earliest && s.started_at <= latest
            ? Math.min(s.started_at, now)
            : firstAt;

    const { inserted } = await usageRepository.recordBatch({
        userId: input.ctx.user.id,
        deviceId: input.ctx.deviceId || null,
        clientSession: s.id,
        client: s.client,
        appVersion: s.client_version?.slice(0, 32) || null,
        os: s.os?.slice(0, 32) || null,
        country: input.geo.country,
        region: input.geo.region,
        city: input.geo.city,
        startedAt: new Date(startedAt),
        events,
    });
    pruneOccasionally(now);
    return { tracking: true, accepted: inserted };
}

// ── Admin views ─────────────────────────────────────────────────────────────

export interface FeatureFigure {
    kind: string;
    id: string;
    label: string;
    uses: number;
    members: number;
    totalMs: number;
    lastAt: string;
}

function toFigures(
    rows: Awaited<ReturnType<typeof usageRepository.featureTotals>>,
): FeatureFigure[] {
    return rows.map(r => ({
        kind: r.kind,
        id: r.feature,
        label: usageLabel(r.kind, r.feature),
        uses: Number(r.uses),
        members: Number(r.members),
        totalMs: Number(r.total_ms),
        lastAt: new Date(r.last_at).toISOString(),
    }));
}

function fillDays(
    rows: { day: string; members: number; sessions: number }[],
    days: number,
    now: number,
) {
    const byDay = new Map(rows.map(r => [r.day, r]));
    const out: { day: string; members: number; sessions: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
        const day = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
        const row = byDay.get(day);
        out.push({
            day,
            members: Number(row?.members ?? 0),
            sessions: Number(row?.sessions ?? 0),
        });
    }
    return out;
}

export async function getUsageOverview(days: number, now: number = Date.now()) {
    const [
        totals,
        daily,
        features,
        transitions,
        countries,
        clients,
        members,
        signIns,
        signInCountries,
    ] = await Promise.all([
        usageRepository.totals(days),
        usageRepository.dailyMembers(days),
        usageRepository.featureTotals(days),
        usageRepository.toolTransitions(days, 12),
        usageRepository.countries(days),
        usageRepository.clients(days),
        usageRepository.topMembers(days, 50),
        usageRepository.signInTotals(days),
        usageRepository.signInCountries(days),
    ]);
    const figures = toFigures(features);
    // Sign-ins and app sessions by country, one row per country.
    const places = new Map<
        string,
        {
            country: string | null;
            signIns: number;
            members: number;
            sessions: number;
            activeMs: number;
        }
    >();
    for (const c of signInCountries) {
        const key = c.country ?? "";
        places.set(key, {
            country: c.country,
            signIns: Number(c.sign_ins),
            members: Number(c.members),
            sessions: 0,
            activeMs: 0,
        });
    }
    for (const c of countries) {
        const key = c.country ?? "";
        const row = places.get(key) ?? {
            country: c.country,
            signIns: 0,
            members: 0,
            sessions: 0,
            activeMs: 0,
        };
        row.members = Math.max(row.members, Number(c.members));
        row.sessions = Number(c.sessions);
        row.activeMs = Number(c.active_ms);
        places.set(key, row);
    }
    return {
        totals: {
            members: Number(totals?.members ?? 0),
            sessions: Number(totals?.sessions ?? 0),
            activeMs: Number(totals?.active_ms ?? 0),
            events: Number(totals?.events ?? 0),
            signIns: Number(signIns?.sign_ins ?? 0),
            signInMembers: Number(signIns?.members ?? 0),
        },
        daily: fillDays(daily, Math.min(days, 90), now),
        tools: figures.filter(f => f.kind === "tool"),
        actions: figures.filter(f => f.kind === "action"),
        commands: figures.filter(f => f.kind === "command"),
        transitions: transitions.map(t => ({
            from: usageLabel("tool", t.from_feature),
            to: usageLabel("tool", t.to_feature),
            count: Number(t.n),
        })),
        places: [...places.values()].sort(
            (a, b) => b.signIns + b.sessions - (a.signIns + a.sessions),
        ),
        clients: clients.map(c => ({
            client: c.client,
            members: Number(c.members),
            sessions: Number(c.sessions),
        })),
        members: members.map(m => ({
            userId: m.user_id,
            email: m.email,
            name: m.name,
            sessions: Number(m.sessions),
            activeMs: Number(m.active_ms),
            events: Number(m.events),
            lastAt: new Date(m.last_at).toISOString(),
            country: m.country || null,
        })),
    };
}

export interface TimelineStep {
    at: string;
    kind: string;
    id: string;
    label: string;
    ms: number | null;
}

export interface TimelineSession {
    id: string;
    client: string;
    appVersion: string | null;
    os: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    startedAt: string;
    lastAt: string;
    activeMs: number;
    eventCount: number;
    steps: TimelineStep[];
}

const TIMELINE_SESSIONS = 25;

/**
 * A session's events in order, with back-to-back visits to the same tool (the
 * window lost focus and came back, nothing else happened between) shown as one
 * step with their time added up.
 */
export function timelineSteps(events: UsageEventRow[]): TimelineStep[] {
    const steps: TimelineStep[] = [];
    for (const e of events) {
        const ms = e.duration_ms === null ? null : Number(e.duration_ms);
        const prev = steps[steps.length - 1];
        if (
            prev &&
            e.kind === "tool" &&
            prev.kind === "tool" &&
            prev.id === e.feature
        ) {
            prev.ms = (prev.ms ?? 0) + (ms ?? 0);
            continue;
        }
        steps.push({
            at: new Date(e.at).toISOString(),
            kind: e.kind,
            id: e.feature,
            label: usageLabel(e.kind, e.feature),
            ms,
        });
    }
    return steps;
}

/** A member's use of one tool, with what they did while it was in front. */
export interface MemberToolUsage {
    id: string;
    label: string;
    visits: number;
    totalMs: number;
    avgMs: number;
    daysUsed: number;
    sessions: number;
    firstAt: string;
    lastAt: string;
    /** Actions and commands run while this tool was in front, most used first. */
    steps: { kind: string; id: string; label: string; n: number }[];
}

function memberToolBreakdown(
    tools: Awaited<ReturnType<typeof usageRepository.memberTools>>,
    steps: Awaited<ReturnType<typeof usageRepository.memberStepsByTool>>,
): MemberToolUsage[] {
    const byTool = new Map<string, MemberToolUsage["steps"]>();
    for (const s of steps) {
        const list = byTool.get(s.tool) ?? [];
        list.push({
            kind: s.kind,
            id: s.feature,
            label: usageLabel(s.kind, s.feature),
            n: Number(s.n),
        });
        byTool.set(s.tool, list);
    }
    return tools.map(t => {
        const visits = Number(t.visits);
        const totalMs = Number(t.total_ms);
        return {
            id: t.feature,
            label: usageLabel("tool", t.feature),
            visits,
            totalMs,
            avgMs: visits ? Math.round(totalMs / visits) : 0,
            daysUsed: Number(t.days_used),
            sessions: Number(t.sessions),
            firstAt: new Date(t.first_at).toISOString(),
            lastAt: new Date(t.last_at).toISOString(),
            steps: (byTool.get(t.feature) ?? []).sort(
                (a, b) => b.n - a.n || a.label.localeCompare(b.label),
            ),
        };
    });
}

export async function getMemberUsage(userId: string, days: number) {
    const member = await usageRepository.findMember(userId);
    if (!member) return null;
    const [summary, features, sessions, tools, steps] = await Promise.all([
        usageRepository.memberSummary(userId),
        usageRepository.featureTotals(days, userId),
        usageRepository.sessionsForUser(userId, days, TIMELINE_SESSIONS),
        usageRepository.memberTools(userId, days),
        usageRepository.memberStepsByTool(userId, days),
    ]);
    const events = await usageRepository.eventsForSessions(
        sessions.map(s => s.id),
    );
    const bySession = new Map<string, UsageEventRow[]>();
    for (const e of events) {
        const list = bySession.get(e.session_id) ?? [];
        list.push(e);
        bySession.set(e.session_id, list);
    }
    const figures = toFigures(features);
    return {
        member: {
            id: member.id,
            email: member.email,
            name: member.name,
            createdAt: new Date(member.created_at).toISOString(),
        },
        signIns: {
            total: Number(summary.signIns?.total ?? 0),
            last30d: Number(summary.signIns?.last_30d ?? 0),
            failed: Number(summary.signIns?.failed ?? 0),
            lastAt: summary.signIns?.last_at
                ? new Date(summary.signIns.last_at).toISOString()
                : null,
        },
        places: summary.places.map(p => ({
            country: p.country,
            city: p.city,
            seen: Number(p.seen),
            lastAt: new Date(p.last_at).toISOString(),
        })),
        allTime: {
            sessions: Number(summary.firstLast?.sessions ?? 0),
            activeMs: Number(summary.firstLast?.active_ms ?? 0),
            firstAt: summary.firstLast?.first_at
                ? new Date(summary.firstLast.first_at).toISOString()
                : null,
            lastAt: summary.firstLast?.last_at
                ? new Date(summary.firstLast.last_at).toISOString()
                : null,
        },
        tools: figures.filter(f => f.kind === "tool"),
        byTool: memberToolBreakdown(tools, steps),
        actions: figures.filter(f => f.kind === "action"),
        commands: figures.filter(f => f.kind === "command"),
        sessions: sessions.map((s): TimelineSession => ({
            id: s.id,
            client: s.client,
            appVersion: s.app_version,
            os: s.os,
            country: s.country,
            region: s.region,
            city: s.city,
            startedAt: new Date(s.started_at).toISOString(),
            lastAt: new Date(s.last_event_at).toISOString(),
            activeMs: Number(s.active_ms),
            eventCount: Number(s.event_count),
            steps: timelineSteps(bySession.get(s.id) ?? []),
        })),
    };
}
