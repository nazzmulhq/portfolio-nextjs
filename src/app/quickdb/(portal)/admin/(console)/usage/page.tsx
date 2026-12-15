import type { Metadata } from "next";
import Link from "next/link";
import { BarList, TimeChart, type ChartBucket, type Tone } from "@src/components/quickdb-portal/charts";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatDateTime, formatNumber, formatRelative } from "@src/components/quickdb-portal/format";
import { Badge, Card, Kpi, PageHeader, withQuery, type BadgeTone } from "@src/components/quickdb-portal/ui";
import { countryName } from "@src/lib/qdb/geo";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_PLANS, ADMIN_USAGE, adminUserPath } from "@src/lib/qdb/portalPaths";
import {
    getMemberUsage,
    getUsageOverview,
    parseUsageRange,
    USAGE_RANGES,
    type FeatureFigure,
    type TimelineSession,
} from "@src/lib/qdb/services/usageService";
import { formatDuration, usageKindLabel } from "@src/lib/qdb/usage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feature usage" };

const CLIENT_LABELS: Record<string, string> = { vscode: "VS Code extension", desktop: "Desktop app" };
const OS_LABELS: Record<string, string> = { darwin: "macOS", win32: "Windows", linux: "Linux" };
const KIND_TONES: Record<string, BadgeTone> = { tool: "teal", action: "amber", command: "slate" };

// 24-hour clock so a step's time never wraps ("21:17:16", not "9:17:16 / PM").
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC" });

/** "1 member", "3 members". */
function count(n: number, one: string, many: string): string {
    return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

function place(country: string | null, city?: string | null): string {
    if (!country) return "Unknown";
    return city ? `${city}, ${countryName(country)}` : countryName(country);
}

function RangeSwitch({ current, member }: { current: string; member?: string }) {
    return (
        <nav className="qdb-seg" aria-label="Time range">
            {USAGE_RANGES.map(r => (
                <Link
                    key={r.id}
                    href={withQuery(ADMIN_USAGE, { member, range: r.id === "30d" ? undefined : r.id })}
                    aria-current={current === r.id ? "true" : undefined}
                    scroll={false}
                >
                    {r.label}
                </Link>
            ))}
        </nav>
    );
}

function TrackingNotice({ on }: { on: boolean }) {
    if (on) return null;
    return (
        <p className="qdb-alert qdb-alert-warn" role="status">
            Collecting feature usage is switched off, so the extension and desktop app send nothing new. Turn on{" "}
            <Link href={withQuery(ADMIN_PLANS, { panel: "access" })} className="qdb-link">
                Collect feature usage
            </Link>{" "}
            in Access &amp; sign-in.
        </p>
    );
}

function featureItems(figures: FeatureFigure[], by: "time" | "uses", limit = 15) {
    return figures
        .filter(f => (by === "time" ? f.totalMs > 0 : f.uses > 0))
        .slice(0, limit)
        .map(f => ({
            name: f.label,
            value: by === "time" ? f.totalMs : f.uses,
            hint:
                by === "time"
                    ? `${count(f.uses, "visit", "visits")} · ${count(f.members, "member", "members")}`
                    : `${count(f.members, "member", "members")} · last ${formatRelative(f.lastAt)}`,
        }));
}

function dayBuckets(days: { day: string }[]): ChartBucket[] {
    return days.map(d => ({ key: d.day, label: formatDate(`${d.day}T00:00:00Z`).replace(/, \d{4}$/, ""), title: formatDate(`${d.day}T00:00:00Z`) }));
}

export default async function AdminUsagePage({ searchParams }: PageProps<"/quickdb/admin/usage">) {
    const params = await searchParams;
    await requireAdminPortalSession("admin.users.read");
    const range = parseUsageRange(firstParam(params.range));
    const memberId = firstParam(params.member);
    const policy = await getPortalPolicy();
    if (memberId) return <MemberUsage memberId={memberId} range={range} trackingOn={policy.usageTracking} />;

    const data = await getUsageOverview(range.days);
    const { totals } = data;
    const avgSession = totals.sessions ? totals.activeMs / totals.sessions : 0;
    const clientTones: Tone[] = ["1", "2", "3"];

    return (
        <>
            <PageHeader
                title="Feature usage"
                description="Which tools members open, how long they stay, what they run, and where they sign in from. Open a member for every session step by step."
                actions={<RangeSwitch current={range.id} />}
            />
            <TrackingNotice on={policy.usageTracking} />

            <section className="qdb-kpis" aria-label="Usage summary">
                <Kpi label="Active members" value={formatNumber(totals.members)} note={`Used a tool in ${range.label}`} />
                <Kpi label="Sessions" value={formatNumber(totals.sessions)} note="App runs that reported usage" />
                <Kpi label="Time in tools" value={formatDuration(totals.activeMs)} note={`About ${formatDuration(avgSession)} a session`} />
                <Kpi
                    label="Sign-ins"
                    value={formatNumber(totals.signIns)}
                    note={`${formatNumber(totals.signInMembers)} ${totals.signInMembers === 1 ? "member" : "members"} signed in`}
                />
            </section>

            <div className="qdb-dash-grid">
                <Card title="Active members per day" description="Members who used a tool (line) and app sessions (bars), by UTC day." className="qdb-dash-wide">
                    <TimeChart
                        label="Active members per day"
                        buckets={dayBuckets(data.daily)}
                        bars={[{ name: "Sessions", tone: "1", values: data.daily.map(d => d.sessions) }]}
                        lines={[{ name: "Members", tone: "2", values: data.daily.map(d => d.members) }]}
                    />
                </Card>

                <Card title="Where members are" description="Sign-ins and app sessions by country.">
                    <BarList
                        items={data.places.slice(0, 12).map(p => ({
                            name: countryName(p.country),
                            value: p.signIns + p.sessions,
                            hint: `${count(p.members, "member", "members")} · ${count(p.signIns, "sign-in", "sign-ins")} · ${count(p.sessions, "session", "sessions")}`,
                        }))}
                        tone="3"
                        stacked
                        empty="No locations yet. They come from the host's geolocation headers, so local development shows none."
                    />
                </Card>

                <Card title="Time per tool" description="How long each tool was the panel in front, summed over every visit." className="qdb-dash-wide">
                    <BarList items={featureItems(data.tools, "time")} format={formatDuration} empty="No tool visits reported yet." />
                </Card>

                <Card title="Apps" description="Which app sessions came from.">
                    <BarList
                        items={data.clients.map((c, i) => ({
                            name: CLIENT_LABELS[c.client] ?? c.client,
                            value: c.sessions,
                            tone: clientTones[i % clientTones.length],
                            hint: count(c.members, "member", "members"),
                        }))}
                        empty="No sessions yet."
                    />
                </Card>

                <Card title="Actions run" description="Plan actions members used (add rows, export, save a chart…).">
                    <BarList items={featureItems(data.actions, "uses")} tone="4" empty="No actions reported yet." />
                </Card>

                <Card title="Commands" description="QuickDB commands run from menus, the palette and the sidebar.">
                    <BarList items={featureItems(data.commands, "uses")} tone="5" empty="No commands reported yet." />
                </Card>

                <Card title="Common next steps" description="Which tool members opened right after another one.">
                    {data.transitions.length ? (
                        <ol className="qdb-usage-paths">
                            {data.transitions.map(t => (
                                <li key={`${t.from}>${t.to}`}>
                                    <span>{t.from}</span>
                                    <span aria-hidden="true">→</span>
                                    <span>{t.to}</span>
                                    <span className="qdb-mono">{formatNumber(t.count)}×</span>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="qdb-hint">Shows once members move between tools.</p>
                    )}
                </Card>

                <Card title="Members" description="Ranked by time in tools. Open one for each session step by step." className="qdb-dash-full" flush>
                    {data.members.length ? (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable">
                                <thead>
                                    <tr>
                                        <th scope="col">Member</th>
                                        <th scope="col">Country</th>
                                        <th scope="col">Sessions</th>
                                        <th scope="col">Time in tools</th>
                                        <th scope="col">Events</th>
                                        <th scope="col">Last active</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.members.map(m => (
                                        <tr key={m.userId}>
                                            <td data-label="Member">
                                                <Link href={withQuery(ADMIN_USAGE, { member: m.userId, range: range.id === "30d" ? undefined : range.id })} className="qdb-link">
                                                    <span className="qdb-cell-main">{m.name || m.email}</span>
                                                </Link>
                                                {m.name && <span className="qdb-cell-sub">{m.email}</span>}
                                            </td>
                                            <td data-label="Country">{countryName(m.country)}</td>
                                            <td data-label="Sessions" className="qdb-mono">
                                                {formatNumber(m.sessions)}
                                            </td>
                                            <td data-label="Time in tools" className="qdb-mono">
                                                {formatDuration(m.activeMs)}
                                            </td>
                                            <td data-label="Events" className="qdb-mono">
                                                {formatNumber(m.events)}
                                            </td>
                                            <td data-label="Last active">{formatRelative(m.lastAt)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="qdb-hint qdb-usage-empty">
                            Nothing reported in {range.label}. Members&apos; apps send usage while they are signed in and VS Code&apos;s telemetry
                            setting allows it.
                        </p>
                    )}
                </Card>
            </div>
        </>
    );
}

async function MemberUsage({
    memberId,
    range,
    trackingOn,
}: {
    memberId: string;
    range: (typeof USAGE_RANGES)[number];
    trackingOn: boolean;
}) {
    const data = await getMemberUsage(memberId, range.days);
    if (!data) {
        return (
            <>
                <PageHeader title="Feature usage" actions={<RangeSwitch current={range.id} />} />
                <p className="qdb-alert qdb-alert-warn" role="status">
                    No member has that id.{" "}
                    <Link href={ADMIN_USAGE} className="qdb-link">
                        Back to every member
                    </Link>
                </p>
            </>
        );
    }
    const { member, signIns, allTime } = data;
    const rangeMs = data.sessions.reduce((s, x) => s + x.activeMs, 0);
    const countries = new Set(data.places.map(p => p.country).filter(Boolean));

    return (
        <>
            <PageHeader
                title={member.name || member.email}
                badges={<Badge tone="slate">Member since {formatDate(member.createdAt)}</Badge>}
                description={
                    <>
                        {member.name && <>{member.email} · </>}
                        <Link href={ADMIN_USAGE} className="qdb-link">
                            Every member
                        </Link>{" "}
                        ·{" "}
                        <Link href={adminUserPath(member.id)} className="qdb-link">
                            Manage account
                        </Link>
                    </>
                }
                actions={<RangeSwitch current={range.id} member={member.id} />}
            />
            <TrackingNotice on={trackingOn} />

            <section className="qdb-kpis" aria-label="Member summary">
                <Kpi
                    label="Sign-ins"
                    value={formatNumber(signIns.total)}
                    note={`${formatNumber(signIns.last30d)} in the last 30 days · last ${formatRelative(signIns.lastAt)}${signIns.failed ? ` · ${formatNumber(signIns.failed)} failed` : ""}`}
                />
                <Kpi
                    label="Sessions"
                    value={formatNumber(data.sessions.length)}
                    note={`${data.sessions.length >= 25 ? `Latest 25 in ${range.label}` : `In ${range.label}`} · ${formatNumber(allTime.sessions)} kept in all`}
                />
                <Kpi label="Time in tools" value={formatDuration(rangeMs)} note={`${formatDuration(allTime.activeMs)} in all kept sessions`} />
                <Kpi
                    label="Location"
                    value={data.places[0] ? place(data.places[0].country, data.places[0].city) : "Unknown"}
                    note={countries.size > 1 ? `${countries.size} countries seen` : "Latest place seen"}
                />
            </section>

            <div className="qdb-dash-grid">
                <Card title="Time per tool" description={`Summed over ${range.label}.`} className="qdb-dash-wide">
                    <BarList items={featureItems(data.tools, "time", 30)} format={formatDuration} empty="No tool visits in this range." />
                </Card>

                <Card title="Places" description="From sign-ins and app sessions.">
                    {data.places.length ? (
                        <ul className="qdb-usage-places">
                            {data.places.map(p => (
                                <li key={`${p.country}|${p.city}`}>
                                    <span className="qdb-cell-main">{place(p.country, p.city)}</span>
                                    <span className="qdb-cell-sub">
                                        {formatNumber(p.seen)}× · last {formatRelative(p.lastAt)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="qdb-hint">No location yet. It comes from the host&apos;s geolocation headers.</p>
                    )}
                </Card>

                <Card title="Actions" description="How often each plan action ran.">
                    <BarList items={featureItems(data.actions, "uses", 30)} tone="4" empty="No actions in this range." />
                </Card>

                <Card title="Commands" description="QuickDB commands this member ran." className="qdb-dash-wide">
                    <BarList items={featureItems(data.commands, "uses", 30)} tone="5" empty="No commands in this range." />
                </Card>

                <Card
                    title="Sessions, step by step"
                    description="Each app run with every tool opened (and how long it stayed in front), action and command, in order. Times are UTC."
                    className="qdb-dash-full"
                >
                    {data.sessions.length ? (
                        <div className="qdb-usage-sessions">
                            {data.sessions.map((s, i) => (
                                <SessionTimeline key={s.id} session={s} open={i === 0} />
                            ))}
                        </div>
                    ) : (
                        <p className="qdb-hint">No sessions in {range.label}.</p>
                    )}
                </Card>
            </div>
        </>
    );
}

function SessionTimeline({ session: s, open }: { session: TimelineSession; open: boolean }) {
    const app = [CLIENT_LABELS[s.client] ?? s.client, s.appVersion, s.os ? (OS_LABELS[s.os] ?? s.os) : null].filter(Boolean).join(" · ");
    return (
        <details className="qdb-usage-session" open={open}>
            <summary>
                <span className="qdb-cell-main">{formatDateTime(s.startedAt)}</span>
                <span className="qdb-cell-sub">
                    {app} · {place(s.country, s.city)}
                </span>
                <span className="qdb-usage-session-figs">
                    <Badge tone="teal">{formatDuration(s.activeMs)}</Badge>
                    <Badge tone="slate" plain>
                        {formatNumber(s.eventCount)} {s.eventCount === 1 ? "step" : "steps"}
                    </Badge>
                </span>
            </summary>
            {s.steps.length ? (
                <ol className="qdb-usage-steps">
                    {s.steps.map((step, i) => (
                        <li key={`${i}-${step.at}`} data-kind={step.kind}>
                            <time dateTime={step.at} className="qdb-mono">
                                {TIME_FMT.format(new Date(step.at))}
                            </time>
                            <Badge tone={KIND_TONES[step.kind] ?? "slate"} plain>
                                {usageKindLabel(step.kind)}
                            </Badge>
                            <span className="qdb-usage-step-name">
                                {step.kind === "tool" ? "Opened " : step.kind === "action" ? "Ran " : ""}
                                <strong>{step.label}</strong>
                            </span>
                            {step.ms !== null && <span className="qdb-usage-step-ms">stayed {formatDuration(step.ms)}</span>}
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="qdb-hint">This session reported no steps.</p>
            )}
            <p className="qdb-hint">
                Started {formatDateTime(s.startedAt)} · last step {formatDateTime(s.lastAt)}
            </p>
        </details>
    );
}
