import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatMoney, formatNumber, formatRelative } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import {
    Badge,
    EmptyRow,
    PageHeader,
    Panel,
    Readout,
    ReadoutCell,
    StatusBadge,
} from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { getAdminOverviewStats } from "@src/lib/qdb/services/adminService";
import { PLAN_MODE_META } from "@src/lib/qdb/services/platformPolicyService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin overview" };

function SignupChart({ data }: { data: { day: string; count: number }[] }) {
    const max = Math.max(1, ...data.map(d => d.count));
    const barW = 14;
    const gap = 6;
    const h = 64;
    return (
        <svg
            className="qdb-spark"
            viewBox={`0 0 ${data.length * (barW + gap)} ${h}`}
            width="100%"
            height={h}
            role="img"
            aria-label={`New sign-ups per day for the last 14 days: ${data.map(d => d.count).join(", ")}`}
            preserveAspectRatio="none"
        >
            {data.map((d, i) => {
                const barH = d.count === 0 ? 2 : Math.max(4, Math.round((d.count / max) * (h - 4)));
                return (
                    <rect
                        key={d.day}
                        x={i * (barW + gap)}
                        y={h - barH}
                        width={barW}
                        height={barH}
                        rx={2}
                        className={d.count === 0 ? "zero" : undefined}
                    >
                        <title>{`${d.day}: ${d.count}`}</title>
                    </rect>
                );
            })}
        </svg>
    );
}

export default async function AdminOverviewPage({ searchParams }: PageProps<"/quickdb/admin">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.access");
    const can = (permission: string) => hasAdminAccess(session.user, permission);
    const [stats, policy] = await Promise.all([getAdminOverviewStats(), getPortalPolicy()]);
    const totalSubs = stats.planMix.reduce((s, p) => s + p.active + p.trialing, 0);
    const signups14 = stats.signups14d.reduce((s, d) => s + d.count, 0);
    const shortcuts = [
        {
            href: "/quickdb/admin/users",
            label: "Users & roles",
            description: "Review member accounts and permissions.",
            icon: "users" as const,
            permission: "admin.users.read",
        },
        {
            href: "/quickdb/admin/plans",
            label: "Plans & billing",
            description: "Manage plans, subscriptions and features.",
            icon: "plans" as const,
            permission: "admin.subscriptions.manage",
        },
        {
            href: "/quickdb/admin/access",
            label: "Access & sign-in",
            description: "Control sign-ups, onboarding and admin MFA.",
            icon: "gate" as const,
            permission: "admin.settings.manage",
        },
        {
            href: "/quickdb/admin/security-events",
            label: "Security events",
            description: "Review blocked requests and suspicious activity.",
            icon: "alert" as const,
            permission: "admin.security.read",
        },
    ].filter(item => can(item.permission));

    return (
        <>
            <PageHeader
                title="Overview"
                eyebrow="Admin console"
                description="Members, revenue and security across the whole QuickDB workspace."
                actions={
                    (can("admin.subscriptions.manage") || can("admin.settings.manage")) && (
                        <>
                            {can("admin.subscriptions.manage") && (
                                <Link href="/quickdb/admin/plans" className="qdb-btn qdb-btn-secondary">
                                    Manage plans
                                </Link>
                            )}
                            {can("admin.settings.manage") && (
                                <Link href="/quickdb/admin/access" className="qdb-btn qdb-btn-primary">
                                    Access settings
                                </Link>
                            )}
                        </>
                    )
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            {shortcuts.length > 0 && (
                <section className="qdb-admin-shortcuts" aria-labelledby="qdb-admin-shortcuts-title">
                    <div className="qdb-admin-shortcuts-heading">
                        <h2 className="qdb-h2" id="qdb-admin-shortcuts-title">
                            Quick actions
                        </h2>
                        <p className="qdb-lede">Jump to a commonly used workspace task.</p>
                    </div>
                    <div className="qdb-admin-shortcut-grid">
                        {shortcuts.map(item => (
                            <Link key={item.href} href={item.href} className="qdb-admin-shortcut">
                                <span className="qdb-admin-shortcut-icon">
                                    <Icon name={item.icon} />
                                </span>
                                <span className="qdb-admin-shortcut-copy">
                                    <span className="qdb-admin-shortcut-title">{item.label}</span>
                                    <span className="qdb-admin-shortcut-description">{item.description}</span>
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            <section className="qdb-admin-section" aria-labelledby="qdb-admin-signals-title">
                <div className="qdb-admin-section-head">
                    <h2 className="qdb-h2" id="qdb-admin-signals-title">
                        Workspace signals
                    </h2>
                    <p className="qdb-lede">A quick read on members, subscriptions, sign-ins and security.</p>
                </div>
                <Readout label="Key numbers">
                    <ReadoutCell
                        label="Members"
                        value={formatNumber(stats.totalUsers)}
                        note={`${formatNumber(stats.newUsers7d)} joined this week`}
                    />
                    <ReadoutCell
                        label="Active subscriptions"
                        value={formatNumber(stats.activeSubscriptions)}
                        note={`${formatNumber(stats.planMix.reduce((s, p) => s + p.trialing, 0))} on trial`}
                    />
                    <ReadoutCell
                        label="Monthly recurring"
                        value={formatMoney(stats.mrrCents, stats.planMix[0]?.currency || "usd")}
                        note="Estimated from paid plans"
                    />
                    <ReadoutCell label="Active devices" value={formatNumber(stats.activeDevices)} />
                    <ReadoutCell
                        label="Sign-ins, 24 h"
                        value={formatNumber(stats.loginsOk24h)}
                        note={stats.loginsFailed24h > 0 ? `${formatNumber(stats.loginsFailed24h)} failed` : "No failures"}
                    />
                    {can("admin.security.read") && (
                        <ReadoutCell
                            label="Security events, 7 d"
                            value={formatNumber(stats.securityEvents7d)}
                            note={
                                <Link href="/quickdb/admin/security-events" className="qdb-link">
                                    Review events
                                </Link>
                            }
                        />
                    )}
                </Readout>
            </section>

            <div className="qdb-cols">
                <Panel
                    title="Access & onboarding"
                    description={PLAN_MODE_META[policy.planMode].summary}
                    actions={
                        can("admin.settings.manage") && (
                        <Link href="/quickdb/admin/access" className="qdb-btn qdb-btn-ghost qdb-btn-sm">
                            Change
                        </Link>
                        )
                    }
                >
                    <dl className="qdb-spec">
                        <dt>Access mode</dt>
                        <dd>{PLAN_MODE_META[policy.planMode].label}</dd>
                        <dt>Default plan</dt>
                        <dd className="qdb-data">{policy.defaultPlanCode}</dd>
                        <dt>New sign-ups</dt>
                        <dd>
                            {policy.allowSignups ? (
                                <Badge tone="green">Open</Badge>
                            ) : (
                                <Badge tone="amber">Invite only</Badge>
                            )}
                        </dd>
                        <dt>Maintenance</dt>
                        <dd>{policy.maintenanceMode ? <Badge tone="amber">On</Badge> : <Badge tone="slate">Off</Badge>}</dd>
                        <dt>Admin 2FA</dt>
                        <dd>{policy.requireAdminMfa ? "Required" : "Optional"}</dd>
                    </dl>
                </Panel>

                <Panel title="Plan mix" description={`${formatNumber(totalSubs)} members on an active plan or trial.`}>
                    {stats.planMix.length === 0 ? (
                        <p className="qdb-muted">No active plans yet.</p>
                    ) : (
                        <div className="qdb-mix">
                            {stats.planMix.map(p => (
                                <div key={p.planId} className="qdb-mix-row">
                                    <div className="qdb-mix-head">
                                        <span>
                                            {p.name}{" "}
                                            <span className="qdb-muted">
                                                {p.priceCents === 0 ? "free" : formatMoney(p.priceCents, p.currency)}
                                            </span>
                                        </span>
                                        <span className="qdb-muted">
                                            {formatNumber(p.active)}
                                            {p.trialing > 0 ? ` + ${formatNumber(p.trialing)} trial` : ""}
                                        </span>
                                    </div>
                                    <meter
                                        className="qdb-meter"
                                        min={0}
                                        max={Math.max(1, totalSubs)}
                                        value={p.active + p.trialing}
                                        aria-label={`${p.name}: ${p.active + p.trialing} of ${totalSubs}`}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="qdb-mix-row">
                        <div className="qdb-mix-head">
                            <span>New sign-ups, 14 days</span>
                            <span className="qdb-muted">{formatNumber(signups14)}</span>
                        </div>
                        <SignupChart data={stats.signups14d} />
                    </div>
                </Panel>
            </div>

            {can("admin.security.read") && (
                <div className="qdb-cols">
                    <Panel
                        title="Latest admin activity"
                        flush
                        actions={
                            <Link href="/quickdb/admin/audit-logs" className="qdb-btn qdb-btn-ghost qdb-btn-sm">
                                Full audit log
                            </Link>
                        }
                    >
                        <div className="qdb-table-wrap">
                            <table className="qdb-table">
                                <tbody>
                                    {stats.recentAudits.map(a => (
                                        <tr key={a.id}>
                                            <td>
                                                <div className="qdb-cell-main qdb-data">{a.action}</div>
                                                <div className="qdb-cell-sub">{a.resource_type}</div>
                                            </td>
                                            <td className="qdb-num qdb-muted">{formatRelative(a.created_at)}</td>
                                        </tr>
                                    ))}
                                    {stats.recentAudits.length === 0 && <EmptyRow colSpan={2} title="No activity yet" />}
                                </tbody>
                            </table>
                        </div>
                    </Panel>

                    <Panel
                        title="Latest security events"
                        flush
                        actions={
                            <Link href="/quickdb/admin/security-events" className="qdb-btn qdb-btn-ghost qdb-btn-sm">
                                All events
                            </Link>
                        }
                    >
                        <div className="qdb-table-wrap">
                            <table className="qdb-table">
                                <tbody>
                                    {stats.recentEvents.map(ev => (
                                        <tr key={ev.id}>
                                            <td>
                                                <div className="qdb-cell-main qdb-data">{ev.event_type}</div>
                                                <div className="qdb-cell-sub qdb-data">{ev.request_path || ev.ip_address || "—"}</div>
                                            </td>
                                            <td>
                                                <StatusBadge status={ev.severity} />
                                            </td>
                                            <td className="qdb-num qdb-muted">{formatRelative(ev.created_at)}</td>
                                        </tr>
                                    ))}
                                    {stats.recentEvents.length === 0 && <EmptyRow colSpan={3} title="Nothing suspicious recorded" />}
                                </tbody>
                            </table>
                        </div>
                    </Panel>
                </div>
            )}
        </>
    );
}

