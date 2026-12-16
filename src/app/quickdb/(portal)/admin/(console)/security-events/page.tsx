import type { Metadata } from "next";
import Link from "next/link";
import {
    ActivityChart,
    ActivityEmpty,
    ActivityPager,
    ActivityToolbar,
    activityHref,
    ChipGroup,
    DetailsDisclosure,
    describeAgent,
    WhenCell,
} from "@src/components/quickdb-portal/activity";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatNumber, humanize } from "@src/components/quickdb-portal/format";
import { Badge, Kpi, PageHeader } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_SECURITY, adminMemberPath } from "@src/lib/qdb/portalPaths";
import { getSecurityActivity, parseActivityQuery, SEVERITIES } from "@src/lib/qdb/services/activityService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Security events" };

const SEVERITY_TONE = { critical: "red", high: "red", medium: "amber", low: "slate" } as const;

const EVENT_HINTS: Record<string, string> = {
    TOKEN_REUSE: "A refresh token was used twice; its whole family was revoked.",
    REFRESH_RECOVERED:
        "An editor retried a refresh whose answer it never got (closed or offline mid-request); it got a new token and stayed signed in.",
    CSRF_FAIL: "A form arrived without a valid CSRF token.",
    ADMIN_ESCALATION_BLOCKED: "A signed-in account tried an admin action it lacks permission for.",
    // The next two come from the admin sign-in page, since removed; kept for older log entries.
    ADMIN_LOGIN_DENIED: "A non-admin account tried the admin sign-in.",
    ADMIN_LOGIN_LINK_REFUSED: "An admin sign-in link was asked for a non-admin email.",
    ADMIN_MFA_FAILED: "A wrong 2FA code at admin sign-in.",
    RATE_LIMIT: "Too many requests from one address or for one email.",
    SIGNUP_BLOCKED: "A sign-up the access policy does not allow.",
};

export default async function AdminSecurityEventsPage({ searchParams }: PageProps<"/quickdb/admin/security-events">) {
    const params = await searchParams;
    await requireAdminPortalSession("admin.security.read");
    const query = parseActivityQuery({
        range: firstParam(params.range),
        q: firstParam(params.q),
        page: firstParam(params.page),
        severity: firstParam(params.severity),
    });
    const data = await getSecurityActivity(query);
    const { stats } = data;
    const urgent = stats.critical + stats.high;
    const filtered = Boolean(query.q || query.severity || query.range !== "30d");

    return (
        <>
            <PageHeader
                title="Security events"
                description="Blocked requests and suspicious activity: token reuse, failed CSRF checks, refused admin sign-ins and rate limits."
                badges={urgent > 0 ? <Badge tone="red">{formatNumber(urgent)} need review</Badge> : <Badge tone="green">All clear</Badge>}
            />

            <section className="qdb-kpis qdb-kpis-compact" aria-label="Security summary">
                <Kpi label="Critical" value={formatNumber(stats.critical)} side={<span className="qdb-sevdot" data-sev="critical" />} note="Token reuse and worse" />
                <Kpi label="High" value={formatNumber(stats.high)} side={<span className="qdb-sevdot" data-sev="high" />} note="Act on these soon" />
                <Kpi label="Medium" value={formatNumber(stats.medium)} side={<span className="qdb-sevdot" data-sev="medium" />} note="Refusals and rate limits" />
                <Kpi label="Source addresses" value={formatNumber(stats.ips)} note={`${formatNumber(stats.low)} low-severity events`} />
            </section>

            <section className="qdb-card qdb-card-flush qdb-logcard" aria-label="Security events">
                <ActivityChart data={data.chart} label="Events per day · last 14 days" alertLabel="High or critical" />
                <ActivityToolbar base={ADMIN_SECURITY} query={query} placeholder="Search event, path, email or IP…">
                    <ChipGroup
                        label="Severity"
                        items={[
                            { href: activityHref(ADMIN_SECURITY, query, { severity: undefined }), label: "All", active: !query.severity },
                            ...SEVERITIES.map(s => ({
                                href: activityHref(ADMIN_SECURITY, query, { severity: s }),
                                label: (
                                    <>
                                        <span className="qdb-sevdot" data-sev={s} />
                                        {humanize(s)}
                                    </>
                                ),
                                active: query.severity === s,
                            })),
                        ]}
                    />
                </ActivityToolbar>

                {data.items.length === 0 ? (
                    <ActivityEmpty filtered={filtered} base={ADMIN_SECURITY}>
                        Nothing suspicious so far. Refused or blocked requests appear here.
                    </ActivityEmpty>
                ) : (
                    <div className="qdb-table-wrap">
                        <table className="qdb-table qdb-logtable">
                            <thead>
                                <tr>
                                    <th scope="col">When</th>
                                    <th scope="col">Event</th>
                                    <th scope="col">Severity</th>
                                    <th scope="col">Request</th>
                                    <th scope="col">Source</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.items.map(ev => (
                                    <tr key={ev.id} data-sev={ev.severity}>
                                        <td data-label="When">
                                            <WhenCell value={ev.created_at} />
                                        </td>
                                        <td data-label="Event">
                                            <span className="qdb-cell-main">{humanize(ev.event_type.toLowerCase())}</span>
                                            <span className="qdb-logsub">{EVENT_HINTS[ev.event_type] ?? ev.event_type}</span>
                                            <DetailsDisclosure raw={ev.metadata_json} extra={{ event_code: ev.event_type, user_agent: ev.user_agent }} />
                                        </td>
                                        <td data-label="Severity">
                                            <Badge tone={SEVERITY_TONE[ev.severity as keyof typeof SEVERITY_TONE] ?? "slate"}>{ev.severity}</Badge>
                                        </td>
                                        <td data-label="Request">
                                            <span className="qdb-cell-sub qdb-break">{ev.request_path || "—"}</span>
                                            {ev.user_id && (
                                                <Link href={adminMemberPath(ev.user_id)} className="qdb-link qdb-small qdb-break">
                                                    {ev.user_email || ev.user_id.slice(0, 8)}
                                                </Link>
                                            )}
                                        </td>
                                        <td data-label="Source">
                                            <span className="qdb-cell-main qdb-data">{ev.ip_address || "—"}</span>
                                            <span className="qdb-cell-sub">{describeAgent(ev.user_agent) ?? "Unknown client"}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <ActivityPager base={ADMIN_SECURITY} query={query} page={data.page} pageCount={data.pageCount} total={data.total} noun="events" />
            </section>
        </>
    );
}
