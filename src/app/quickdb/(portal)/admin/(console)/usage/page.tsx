import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarList, TimeChart, type ChartBucket, type Tone } from "@src/components/quickdb-portal/charts";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatNumber, formatRelative } from "@src/components/quickdb-portal/format";
import { Card, Kpi, PageHeader, withQuery } from "@src/components/quickdb-portal/ui";
import { CLIENT_LABELS, count, featureItems, GeoAttribution, TrackingNotice, UsageRangeSwitch } from "@src/components/quickdb-portal/usage";
import { countryName } from "@src/lib/qdb/geo";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_USAGE, adminMemberPath } from "@src/lib/qdb/portalPaths";
import { getUsageOverview, parseUsageRange } from "@src/lib/qdb/services/usageService";
import { formatDuration } from "@src/lib/qdb/usage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feature usage" };

function dayBuckets(days: { day: string }[]): ChartBucket[] {
    return days.map(d => ({ key: d.day, label: formatDate(`${d.day}T00:00:00Z`).replace(/, \d{4}$/, ""), title: formatDate(`${d.day}T00:00:00Z`) }));
}

export default async function AdminUsagePage({ searchParams }: PageProps<"/quickdb/admin/usage">) {
    const params = await searchParams;
    await requireAdminPortalSession("admin.users.read");
    const range = parseUsageRange(firstParam(params.range));
    // One member's usage lives on the member page now; old links still land there.
    const memberId = firstParam(params.member);
    if (memberId) redirect(`${withQuery(adminMemberPath(memberId), { range: range.id === "30d" ? undefined : range.id })}#usage`);
    const policy = await getPortalPolicy();

    const data = await getUsageOverview(range.days);
    const { totals } = data;
    const avgSession = totals.sessions ? totals.activeMs / totals.sessions : 0;
    const clientTones: Tone[] = ["1", "2", "3"];

    return (
        <>
            <PageHeader
                title="Feature usage"
                description="Which tools members open, how long they stay, what they run, and where they sign in from. Open a member for every session step by step."
                actions={<UsageRangeSwitch current={range.id} href={r => withQuery(ADMIN_USAGE, { range: r })} />}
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
                        empty="No locations yet. They come from the host's location headers or the IP database, so local development shows none."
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
                                                <Link href={`${withQuery(adminMemberPath(m.userId), { range: range.id === "30d" ? undefined : range.id })}#usage`} className="qdb-link">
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
            <GeoAttribution />
        </>
    );
}
