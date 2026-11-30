import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listSecurityEvents } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminSecurityEventsPage() {
    const session = await requireAdminPortalSession("admin.security.read");
    const events = await listSecurityEvents(100);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/security-events"
            pageTitle="Security Events & Intrusion Telemetry"
            pageSubtitle="Real-time alerts for token reuse, CSRF rejections, IDOR attempts, rate limits, and prompt injection."
        >
            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Event Type</th>
                            <th>Severity</th>
                            <th>Path</th>
                            <th>IP</th>
                            <th>Time</th>
                        </tr>
                    </thead>
                    <tbody>
                        {events.map(ev => (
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
                                <td className="qdb-mono">{ev.ip_address || "—"}</td>
                                <td className="qdb-muted">{new Date(ev.created_at).toISOString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
