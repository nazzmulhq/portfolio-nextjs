import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAuditLogs } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
    const session = await requireAdminPortalSession("admin.security.read");
    const logs = await listAuditLogs(100);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/audit-logs"
            pageTitle="Immutable Audit Logs"
            pageSubtitle="Every administrative and compliance action recorded with actor, target, and timestamp."
        >
            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Action</th>
                            <th>Resource</th>
                            <th>Actor ID</th>
                            <th>IP Address</th>
                            <th>Timestamp</th>
                        </tr>
                    </thead>
                    <tbody>
                        {logs.map(log => (
                            <tr key={log.id}>
                                <td className="qdb-mono">{log.action}</td>
                                <td>{log.resource_type}</td>
                                <td className="qdb-mono">{log.actor_user_id?.slice(0, 8) || "system"}</td>
                                <td className="qdb-mono">{log.ip_address || "—"}</td>
                                <td className="qdb-muted">
                                    {new Date(log.created_at).toISOString()}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
