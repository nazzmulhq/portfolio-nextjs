import type { Metadata } from "next";
import Link from "next/link";
import {
    BarList,
    CohortTable,
    compact,
    Donut,
    Funnel,
    Heatmap,
    Legend,
    Sparkline,
    TimeChart,
    type Tone,
} from "@src/components/quickdb-portal/charts";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatMoney, formatNumber, formatRelative, humanize } from "@src/components/quickdb-portal/format";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import { Card, PageHeader, withQuery } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_HOME, ADMIN_LOGINS, ADMIN_OVERVIEW, ADMIN_SECURITY, adminMemberPath } from "@src/lib/qdb/portalPaths";
import { getDashboard, type Dashboard } from "@src/lib/qdb/services/dashboardService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Overview" };

const TONES: Tone[] = ["1", "2", "3", "4", "5", "6"];

function pct(value: number | null, digits = 0): string {
    return value === null ? "—" : `${(value * 100).toFixed(digits)}%`;
}

function moneyCompact(cents: number, currency: string): string {
    try {
        return new Intl.NumberFormat("en", {
            style: "currency",
            currency: currency.toUpperCase(),
            notation: "compact",
            maximumFractionDigits: cents >= 100_000 ? 1 : 0,
        }).format(cents / 100);
    } catch {
        return compact(cents / 100);
    }
}

const PROVIDER_LABELS: Record<string, string> = {
    email_magic_link: "Email link",
    github: "GitHub",
    github_dev: "GitHub (dev)",
    google: "Google",
    vscode_pkce: "VS Code",
};

const SURFACE_LABELS: Record<string, string> = { web: "Web portal", vscode: "VS Code", desktop: "Desktop app", admin: "Admin" };

const PLATFORM_LABELS: Record<string, string> = { darwin: "macOS", win32: "Windows", linux: "Linux" };

function label(map: Record<string, string>, value: string): string {
    return map[value] ?? (value ? humanize(value) : "Unknown");
}

/** "▲ 12%" in green, "▼ 4%" in red (or the reverse when lower is better). */
function Change({ value, lowerIsBetter = false }: { value: number | null; lowerIsBetter?: boolean }) {
    if (value === null) return <span className="qdb-delta qdb-delta-new">New</span>;
    if (Math.abs(value) < 0.0005) return <span className="qdb-delta">0%</span>;
    const up = value > 0;
    const good = lowerIsBetter ? !up : up;
    return (
        <span className={`qdb-delta ${good ? "qdb-delta-up" : "qdb-delta-down"}`}>
            {up ? "▲" : "▼"} {Math.abs(value * 100) >= 100 ? Math.round(Math.abs(value * 100)) : Math.abs(value * 100).toFixed(1)}%
        </span>
    );
}

function Tile({
    label: title,
    value,
    change,
    note,
    spark,
    tone = "1",
    lowerIsBetter,
}: {
    label: string;
    value: string;
    change?: number | null;
    note: string;
    spark?: number[];
    tone?: Tone;
    lowerIsBetter?: boolean;
}) {
    return (
        <div className="qdb-dash-kpi">
            <span className="qdb-eyebrow">{title}</span>
            <div className="qdb-dash-kpi-row">
                <span className="qdb-kpi-value">{value}</span>
                {change !== undefined && <Change value={change} lowerIsBetter={lowerIsBetter} />}
            </div>
            <span className="qdb-kpi-note">{note}</span>
            {spark && <Sparkline values={spark} tone={tone} />}
        </div>
    );
}

function RangeSwitch({ data }: { data: Dashboard }) {
    return (
        <nav className="qdb-seg" aria-label="Time range">
            {data.ranges.map(r => (
                <Link
                    key={r.id}
                    href={withQuery(ADMIN_OVERVIEW, { range: r.id === "30d" ? undefined : r.id })}
                    aria-current={data.range.id === r.id ? "true" : undefined}
                    scroll={false}
                >
                    {r.label}
                </Link>
            ))}
        </nav>
    );
}

export default async function AdminOverviewPage({ searchParams }: PageProps<"/quickdb/admin">) {
    const params = await searchParams;
    await requireAdminPortalSession("admin.users.read");
    const data = await getDashboard(firstParam(params.range));
    const { kpis, buckets, currency } = data;
    const money = (c: number) => moneyCompact(c, currency);
    const moneyFull = (c: number) => formatMoney(c, currency);
    const per = data.range.bucket === "day" ? "day" : data.range.bucket;
    const prevLabel = `previous ${data.range.label}`;

    const planSlices = data.plans
        .filter(p => p.active + p.trialing + p.pastDue > 0)
        .map((p, i) => ({
            name: p.name,
            value: p.active + p.trialing + p.pastDue,
            tone: TONES[i % TONES.length],
            note: p.priceCents > 0 ? `${moneyFull(p.mrrCents)} MRR` : "Free",
        }));
    const mrrSlices = data.plans
        .filter(p => p.mrrCents > 0 && p.currency === currency)
        .map((p, i) => ({ name: p.name, value: p.mrrCents, tone: TONES[i % TONES.length] }));

    const sevTones: Record<string, Tone> = { critical: "bad", high: "warn", medium: "3", low: "muted" };
    const severityOrder = ["critical", "high", "medium", "low"] as const;

    return (
        <>
            <PageHeader
                title="Overview"
                description="How QuickDB is doing: members, engagement, revenue, sign-ins, devices and security, all in one place."
                actions={<RangeSwitch data={data} />}
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <section className="qdb-dash-kpis" aria-label="Key figures">
                <Tile
                    label="Members"
                    value={formatNumber(kpis.members.total)}
                    change={kpis.members.change}
                    note={`+${formatNumber(kpis.members.newThisRange)} new vs ${formatNumber(kpis.members.newPrevRange)} in the ${prevLabel}`}
                    spark={kpis.members.spark}
                />
                <Tile
                    label="Active members"
                    value={formatNumber(kpis.active.current)}
                    change={kpis.active.change}
                    note={`Signed in or used the extension · ${formatNumber(kpis.active.previous)} before`}
                    spark={kpis.active.spark}
                    tone="2"
                />
                <Tile
                    label="MRR"
                    value={moneyFull(kpis.mrr.cents)}
                    change={kpis.mrr.change}
                    note={`${formatNumber(kpis.mrr.paidUsers)} paying · ARPU ${moneyFull(kpis.mrr.arpuCents)}`}
                    spark={kpis.mrr.spark}
                    tone="3"
                />
                <Tile
                    label="Revenue collected"
                    value={moneyFull(kpis.revenue.cents)}
                    change={kpis.revenue.change}
                    note={`${formatNumber(kpis.revenue.payments)} payments · ${moneyFull(kpis.revenue.previousCents)} before`}
                    spark={kpis.revenue.spark}
                    tone="4"
                />
                <Tile
                    label="Paid churn"
                    value={pct(kpis.churn.rate, 1)}
                    note={`${formatNumber(kpis.churn.count)} paid plans ended in ${data.range.label}`}
                    tone="bad"
                />
                <Tile
                    label="Trial conversion"
                    value={pct(kpis.trial.rate, 1)}
                    note={`${formatNumber(kpis.trial.converted)} of ${formatNumber(kpis.trial.started)} trials · ${formatNumber(kpis.trial.running)} running`}
                    tone="5"
                />
                <Tile
                    label="Stickiness"
                    value={pct(kpis.active.stickiness)}
                    note={`DAU ${formatNumber(kpis.active.dau)} · WAU ${formatNumber(kpis.active.wau)} · MAU ${formatNumber(kpis.active.mau)}`}
                    tone="6"
                />
                <Tile
                    label="Active devices"
                    value={formatNumber(kpis.devices.active)}
                    note={`${formatNumber(kpis.devices.seenThisWeek)} seen this week · ${formatNumber(kpis.pastDue.count)} past due (${moneyFull(kpis.pastDue.atRiskCents)} at risk)`}
                    tone="2"
                />
            </section>

            <div className="qdb-dash-grid">
                <Card
                    title="Member growth"
                    description={`New members per ${per} and the running total.`}
                    className="qdb-dash-wide"
                    actions={
                        <Link href={ADMIN_HOME} className="qdb-link qdb-small">
                            Members →
                        </Link>
                    }
                >
                    <TimeChart
                        label={`Member growth over ${data.range.label}`}
                        buckets={buckets}
                        bars={[{ name: "New members", tone: "1", values: data.growth.newPerBucket }]}
                        lines={[{ name: "Total members", tone: "2", values: data.growth.cumulative, rightAxis: true }]}
                    />
                </Card>

                <Card title="Members by plan" description="Current active, trialing and past-due subscriptions.">
                    {planSlices.length ? (
                        <Donut slices={planSlices} centerLabel="subscribed" label="Members by plan" />
                    ) : (
                        <p className="qdb-hint">No subscriptions yet.</p>
                    )}
                </Card>

                <Card
                    title="Revenue"
                    description={`Collected payments per ${per} (bars) and paying MRR at the end of each ${per} (line).`}
                    className="qdb-dash-wide"
                >
                    <TimeChart
                        label={`Revenue over ${data.range.label}`}
                        buckets={buckets}
                        bars={[{ name: "Collected", tone: "4", values: data.revenue.perBucket }]}
                        lines={[{ name: "MRR", tone: "3", values: data.revenue.mrrTrend, area: true, rightAxis: true }]}
                        format={money}
                        rightFormat={money}
                        minStep={100}
                    />
                    <p className="qdb-hint">
                        The MRR line is rebuilt from subscription start and end dates, so plans that changed several times are
                        approximate.
                        {data.otherCurrencies.length > 0 &&
                            ` Also billed: ${data.otherCurrencies.map(c => `${formatMoney(c.cents, c.currency)} / mo`).join(", ")}.`}
                    </p>
                </Card>

                <Card title="MRR by plan" description="Where recurring revenue comes from.">
                    {mrrSlices.length ? (
                        <Donut
                            slices={mrrSlices}
                            centerValue={money(kpis.mrr.cents)}
                            centerLabel="per month"
                            format={moneyFull}
                            label="MRR by plan"
                        />
                    ) : (
                        <p className="qdb-hint">No paid subscriptions yet.</p>
                    )}
                </Card>

                <Card
                    title="MRR movements"
                    description={`New paid MRR against churned MRR per ${per}.`}
                    className="qdb-dash-full"
                >
                    <TimeChart
                        label="MRR movements"
                        buckets={buckets}
                        bars={[{ name: "New MRR", tone: "ok", values: data.revenue.movements.map(m => m.added) }]}
                        negativeBars={[{ name: "Churned MRR", tone: "bad", values: data.revenue.movements.map(m => m.churned) }]}
                        lines={[
                            {
                                name: "Net",
                                tone: "3",
                                values: data.revenue.movements.map(m => m.added - m.churned),
                                dashed: true,
                            },
                        ]}
                        format={money}
                        minStep={100}
                        wide
                    />
                </Card>

                <Card
                    title="Engagement"
                    description={
                        data.range.bucket === "day"
                            ? "Members active each day (signed in, or the extension refreshed its session)."
                            : `Average daily active members per ${per}.`
                    }
                    className="qdb-dash-wide"
                >
                    <TimeChart
                        label="Daily active members"
                        buckets={buckets}
                        lines={[{ name: "Active members", tone: "2", values: data.engagement.avgActive, area: true }]}
                    />
                    <div className="qdb-dash-stats">
                        <div>
                            <span className="qdb-eyebrow">Today</span>
                            <strong>{formatNumber(kpis.active.dau)}</strong>
                        </div>
                        <div>
                            <span className="qdb-eyebrow">Last 7 days</span>
                            <strong>{formatNumber(kpis.active.wau)}</strong>
                        </div>
                        <div>
                            <span className="qdb-eyebrow">Last 30 days</span>
                            <strong>{formatNumber(kpis.active.mau)}</strong>
                        </div>
                        <div>
                            <span className="qdb-eyebrow">DAU / MAU</span>
                            <strong>{pct(kpis.active.stickiness)}</strong>
                        </div>
                    </div>
                </Card>

                <Card title="Activation funnel" description={`Members who signed up in the last ${data.range.label}.`}>
                    <Funnel
                        steps={[
                            { name: "Signed up", value: data.funnel.signedUp },
                            { name: "Accepted terms", value: data.funnel.terms },
                            { name: "Finished onboarding", value: data.funnel.onboarded },
                            { name: "Connected a device", value: data.funnel.device, hint: "VS Code or desktop" },
                            { name: "Paying", value: data.funnel.paid },
                        ]}
                    />
                </Card>

                <Card
                    title="When members are active"
                    description={`Sign-ins and extension activity by weekday and hour (UTC), last ${data.range.label}.`}
                    className="qdb-dash-full"
                >
                    <Heatmap grid={data.engagement.heatmap} label="Activity by weekday and hour" />
                </Card>

                <Card
                    title="Retention by sign-up week"
                    description="Share of each week's new members who were active again 1, 2, 3… weeks later."
                    className="qdb-dash-full"
                >
                    <CohortTable cohorts={data.cohorts} />
                </Card>

                <Card
                    title="Sign-ins"
                    description={`Successful and failed sign-ins per ${per} · ${pct(data.signIns.successRate, 1)} succeed.`}
                    className="qdb-dash-wide"
                    actions={
                        <Link href={ADMIN_LOGINS} className="qdb-link qdb-small">
                            Sign-in history →
                        </Link>
                    }
                >
                    <TimeChart
                        label="Sign-ins"
                        buckets={buckets}
                        bars={[
                            { name: "Successful", tone: "1", values: data.signIns.ok },
                            { name: "Failed", tone: "bad", values: data.signIns.failed },
                        ]}
                    />
                </Card>

                <Card title="Sign-in methods" description="Successful sign-ins by provider.">
                    {data.signIns.providers.length ? (
                        <Donut
                            slices={data.signIns.providers.map((p, i) => ({
                                name: label(PROVIDER_LABELS, p.name),
                                value: p.count,
                                tone: TONES[i % TONES.length],
                            }))}
                            centerLabel="sign-ins"
                            label="Sign-in methods"
                        />
                    ) : (
                        <p className="qdb-hint">No sign-ins in this range.</p>
                    )}
                </Card>

                <Card title="Where members sign in">
                    <BarList
                        items={data.signIns.surfaces.map(s => ({ name: label(SURFACE_LABELS, s.name), value: s.count }))}
                        empty="No sign-ins in this range."
                    />
                    <h3 className="qdb-dash-sub">Outcomes</h3>
                    <BarList
                        items={data.signIns.statuses.map(s => ({
                            name: humanize(s.name),
                            value: s.count,
                            tone: s.name === "success" ? "ok" : "bad",
                        }))}
                        empty="No sign-in attempts in this range."
                    />
                </Card>

                <Card
                    title="Devices"
                    description={`${formatNumber(data.devices.active)} active · ${formatNumber(data.devices.addedThisMonth)} added and ${formatNumber(data.devices.uninstalledThisMonth)} uninstalled in 30 days.`}
                >
                    <BarList
                        items={data.devices.platforms.map(p => ({ name: label(PLATFORM_LABELS, p.name), value: p.count, tone: "2" }))}
                        empty="No devices yet."
                    />
                    <h3 className="qdb-dash-sub">Extension versions</h3>
                    <BarList
                        items={data.devices.versions.map(v => ({ name: v.name ? `v${v.name}` : "Unknown", value: v.count, tone: "5" }))}
                        empty="No devices yet."
                    />
                    <h3 className="qdb-dash-sub">
                        Recent uninstalls · {formatNumber(data.devices.uninstalledTotal)} in all
                    </h3>
                    {data.devices.recentUninstalls.length ? (
                        <ul className="qdb-dash-uninstalls">
                            {data.devices.recentUninstalls.map(u => (
                                <li key={`${u.userId}|${u.at}`}>
                                    <Link href={`${adminMemberPath(u.userId)}#devices`} className="qdb-link">
                                        {u.name || u.email}
                                    </Link>
                                    <span className="qdb-hint">
                                        {[u.deviceName, u.version ? `v${u.version}` : null].filter(Boolean).join(" · ")}
                                    </span>
                                    <time dateTime={u.at}>{formatRelative(u.at)}</time>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="qdb-hint">No uninstalls reported yet.</p>
                    )}
                </Card>

                <Card title="Subscription status" description="Every subscription row, current and past.">
                    <BarList
                        items={data.statuses.map(s => ({
                            name: humanize(s.name),
                            value: s.count,
                            tone: s.name === "active" ? "ok" : s.name === "trialing" ? "3" : s.name === "past_due" || s.name === "unpaid" ? "warn" : "muted",
                        }))}
                        empty="No subscriptions yet."
                    />
                </Card>

                <Card
                    title="Security events"
                    description={`Events per ${per} by severity.`}
                    className="qdb-dash-wide"
                    actions={
                        <Link href={ADMIN_SECURITY} className="qdb-link qdb-small">
                            Security events →
                        </Link>
                    }
                >
                    <TimeChart
                        label="Security events by severity"
                        buckets={buckets}
                        bars={severityOrder
                            .slice()
                            .reverse()
                            .map((sev, i) => ({
                                name: humanize(sev),
                                tone: sevTones[sev],
                                values: data.security.perBucket[severityOrder.length - 1 - i],
                            }))}
                    />
                </Card>

                <Card title="Top security events" description={`By type, last ${data.range.label}.`}>
                    <Legend
                        items={severityOrder.map(sev => ({
                            name: humanize(sev),
                            tone: sevTones[sev],
                            value: formatNumber(data.security.totals[sev]),
                        }))}
                    />
                    <BarList
                        items={data.security.top.map(e => ({ name: humanize(e.name.toLowerCase()), value: e.count, tone: "warn" }))}
                        empty="No security events in this range."
                    />
                </Card>

                <Card
                    title="Newest members"
                    className="qdb-dash-full"
                    flush
                    actions={
                        <Link href={ADMIN_HOME} className="qdb-link qdb-small">
                            All members →
                        </Link>
                    }
                >
                    <ul className="qdb-dash-people">
                        {data.recent.map(m => (
                            <li key={m.id}>
                                <Link href={adminMemberPath(m.id)} className="qdb-dash-person">
                                    <ProfileAvatar name={m.name || m.email} avatarUrl={m.avatarUrl} size="small" />
                                    <span className="qdb-dash-person-text">
                                        <strong>{m.name || m.email}</strong>
                                        <span>{m.name ? m.email : ""}</span>
                                    </span>
                                    <span className="qdb-dash-person-meta">
                                        <span className="qdb-tag">{m.plan ?? (m.onboarded ? "No plan" : "Onboarding")}</span>
                                        <time dateTime={m.createdAt}>{formatRelative(m.createdAt)}</time>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </>
    );
}
