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
    WhenCell,
} from "@src/components/quickdb-portal/activity";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatNumber, humanize } from "@src/components/quickdb-portal/format";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import { Badge, type BadgeTone, Kpi, PageHeader } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_AUDIT, adminMemberPath } from "@src/lib/qdb/portalPaths";
import { AUDIT_CATEGORIES, getAuditActivity, parseActivityQuery } from "@src/lib/qdb/services/activityService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Audit logs" };

/** `strip` is the part of the code the badge already says. */
const CATEGORY_STYLE: { prefix: RegExp; strip: RegExp; label: string; tone: BadgeTone }[] = [
    { prefix: /^ADMIN_/, strip: /^ADMIN_/, label: "Admin", tone: "teal" },
    { prefix: /^SECURITY_/, strip: /^SECURITY_/, label: "Security", tone: "red" },
    { prefix: /^(ACCOUNT|MFA)_/, strip: /^ACCOUNT_/, label: "Account", tone: "sky" },
    { prefix: /^(ONBOARDING|SUBSCRIPTION|DEFAULT_PLAN)_/, strip: /^$/, label: "Billing", tone: "amber" },
];

/** "ADMIN_PLAN_CHANGED" → badge "Admin" + "Plan changed". */
function describeAction(action: string) {
    const style = CATEGORY_STYLE.find(s => s.prefix.test(action));
    const rest = style ? action.replace(style.strip, "") : action;
    return { label: style?.label ?? "Other", tone: style?.tone ?? ("slate" as BadgeTone), text: humanize(rest.toLowerCase()).replace(/\bmfa\b/i, "2FA") };
}

export default async function AdminAuditLogsPage({ searchParams }: PageProps<"/quickdb/admin/audit-logs">) {
    const params = await searchParams;
    await requireAdminPortalSession("admin.security.read");
    const query = parseActivityQuery({
        range: firstParam(params.range),
        q: firstParam(params.q),
        page: firstParam(params.page),
        category: firstParam(params.category),
    });
    const data = await getAuditActivity(query);
    const filtered = Boolean(query.q || query.category || query.range !== "30d");

    return (
        <>
            <PageHeader
                title="Audit logs"
                description="Every administrative and account-level change: who made it, to whom, and from where."
            />

            <section className="qdb-kpis qdb-kpis-compact" aria-label="Audit summary">
                <Kpi label="Changes" value={formatNumber(data.stats.total)} note="In the selected range" />
                <Kpi label="By admins" value={formatNumber(data.stats.admin)} note="Users, roles, plans, settings" />
                <Kpi
                    label="Security actions"
                    value={formatNumber(data.stats.security)}
                    side={data.stats.security > 0 ? <Badge tone="red">Review</Badge> : <Badge tone="green">None</Badge>}
                    note="Revoked token families and similar"
                />
                <Kpi label="People acting" value={formatNumber(data.stats.actors)} note="Distinct actors" />
            </section>

            <section className="qdb-card qdb-card-flush qdb-logcard" aria-label="Audit log">
                <ActivityChart data={data.chart} label="Changes per day · last 14 days" alertLabel="Security" />
                <ActivityToolbar base={ADMIN_AUDIT} query={query} placeholder="Search action, resource, email or IP…">
                    <ChipGroup
                        label="Type"
                        items={[
                            { href: activityHref(ADMIN_AUDIT, query, { category: undefined }), label: "All", active: !query.category },
                            ...AUDIT_CATEGORIES.map(c => ({
                                href: activityHref(ADMIN_AUDIT, query, { category: c.id }),
                                label: c.label,
                                active: query.category === c.id,
                            })),
                        ]}
                    />
                </ActivityToolbar>

                {data.items.length === 0 ? (
                    <ActivityEmpty filtered={filtered} base={ADMIN_AUDIT}>
                        Admin actions, profile changes and plan changes show up here as they happen.
                    </ActivityEmpty>
                ) : (
                    <div className="qdb-table-wrap">
                        <table className="qdb-table qdb-logtable">
                            <thead>
                                <tr>
                                    <th scope="col">When</th>
                                    <th scope="col">Action</th>
                                    <th scope="col">Actor</th>
                                    <th scope="col">Target</th>
                                    <th scope="col">IP address</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.items.map(log => {
                                    const action = describeAction(log.action);
                                    const actorName = log.actor_name || log.actor_email || "Unknown";
                                    return (
                                        <tr key={log.id}>
                                            <td data-label="When">
                                                <WhenCell value={log.created_at} />
                                            </td>
                                            <td data-label="Action">
                                                <span className="qdb-logaction">
                                                    <Badge tone={action.tone}>{action.label}</Badge>
                                                    <span className="qdb-cell-main">{action.text}</span>
                                                </span>
                                                <span className="qdb-cell-sub">
                                                    {log.resource_type}
                                                    {log.resource_id && ` · ${log.resource_id.slice(0, 8)}`}
                                                </span>
                                                <DetailsDisclosure raw={log.details_json} extra={{ action_code: log.action }} />
                                            </td>
                                            <td data-label="Actor">
                                                {log.actor_user_id ? (
                                                    <Link href={adminMemberPath(log.actor_user_id)} className="qdb-who qdb-who-link">
                                                        <ProfileAvatar name={actorName} avatarUrl={log.actorAvatarUrl} size="small" />
                                                        <span className="qdb-who-text">
                                                            <span className="qdb-cell-main">{actorName}</span>
                                                            {log.actor_name && <span className="qdb-cell-sub">{log.actor_email}</span>}
                                                        </span>
                                                    </Link>
                                                ) : (
                                                    <span className="qdb-who">
                                                        <span className="qdb-avatar qdb-avatar-sm qdb-avatar-system" aria-hidden="true">
                                                            <svg viewBox="0 0 24 24"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" /></svg>
                                                        </span>
                                                        <span className="qdb-cell-main">System</span>
                                                    </span>
                                                )}
                                            </td>
                                            <td data-label="Target">
                                                {log.target_user_id && log.target_user_id !== log.actor_user_id ? (
                                                    <Link href={adminMemberPath(log.target_user_id)} className="qdb-link qdb-break">
                                                        {log.target_name || log.target_email || log.target_user_id.slice(0, 8)}
                                                    </Link>
                                                ) : log.target_user_id ? (
                                                    <span className="qdb-muted">Themselves</span>
                                                ) : (
                                                    <span className="qdb-muted">—</span>
                                                )}
                                            </td>
                                            <td data-label="IP address" className="qdb-data">
                                                {log.ip_address || <span className="qdb-muted">—</span>}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                <ActivityPager
                    base={ADMIN_AUDIT}
                    query={query}
                    page={data.page}
                    pageCount={data.pageCount}
                    total={data.total}
                    noun="changes"
                />
            </section>
        </>
    );
}
