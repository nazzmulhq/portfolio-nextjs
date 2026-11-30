import Link from "next/link";
import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { getAdminOverviewStats } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.access");
    const stats = await getAdminOverviewStats();

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin"
            pageTitle="Platform Admin Overview"
            pageSubtitle="Real-time governance across users, subscriptions, devices, audit logs, and security telemetry."
            okMessage={params.ok === "mfa_verified" ? "MFA verification succeeded." : null}
            errorMessage={params.error || null}
        >
            <div className="qdb-grid-4">
                <div className="qdb-card">
                    <div className="qdb-muted">Total Users</div>
                    <div className="qdb-kpi-value">{stats.totalUsers}</div>
                    <Link href="/quickdb/admin/users" className="text-xs text-emerald-400 mt-2 inline-block">
                        Manage users →
                    </Link>
                </div>
                <div className="qdb-card">
                    <div className="qdb-muted">Active Subscriptions</div>
                    <div className="qdb-kpi-value">{stats.activeSubscriptions}</div>
                    <Link href="/quickdb/admin/subscriptions" className="text-xs text-emerald-400 mt-2 inline-block">
                        View subscriptions →
                    </Link>
                </div>
                <div className="qdb-card">
                    <div className="qdb-muted">Active Devices</div>
                    <div className="qdb-kpi-value">{stats.activeDevices}</div>
                    <Link href="/quickdb/admin/devices" className="text-xs text-emerald-400 mt-2 inline-block">
                        Inspect devices →
                    </Link>
                </div>
                <div className="qdb-card">
                    <div className="qdb-muted">Security Events (7d)</div>
                    <div className="qdb-kpi-value">{stats.securityEvents7d}</div>
                    <Link href="/quickdb/admin/security-events" className="text-xs text-emerald-400 mt-2 inline-block">
                        Inspect alerts →
                    </Link>
                </div>
            </div>

            <div className="qdb-grid-2">
                <div className="qdb-card">
                    <h2 className="qdb-h2">Recent Immutable Audit Logs</h2>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>Action</th>
                                    <th>Resource</th>
                                    <th>IP</th>
                                </tr>
                            </thead>
                            <tbody>
                                {stats.recentAudits.map(a => (
                                    <tr key={a.id}>
                                        <td className="qdb-mono">{a.action}</td>
                                        <td>{a.resource_type}</td>
                                        <td className="qdb-mono">{a.ip_address || "—"}</td>
                                    </tr>
                                ))}
                                {stats.recentAudits.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="qdb-muted">
                                            No audit logs recorded yet.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="qdb-card">
                    <h2 className="qdb-h2">Recent Security Telemetry</h2>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>Event</th>
                                    <th>Severity</th>
                                    <th>Path</th>
                                </tr>
                            </thead>
                            <tbody>
                                {stats.recentEvents.map(ev => (
                                    <tr key={ev.id}>
                                        <td className="qdb-mono">{ev.event_type}</td>
                                        <td>
                                            <span
                                                className={
                                                    ev.severity === "critical" || ev.severity === "high"
                                                        ? "qdb-badge qdb-badge-red"
                                                        : "qdb-badge qdb-badge-amber"
                                                }
                                            >
                                                {ev.severity}
                                            </span>
                                        </td>
                                        <td className="qdb-mono">{ev.request_path || "—"}</td>
                                    </tr>
                                ))}
                                {stats.recentEvents.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="qdb-muted">
                                            No security anomalies detected.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </PortalShell>
    );
}
