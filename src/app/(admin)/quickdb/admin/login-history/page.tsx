import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listGlobalLoginHistory } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminLoginHistoryPage() {
    const session = await requireAdminPortalSession("admin.users.read");
    const rows = await listGlobalLoginHistory(100);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/login-history"
            pageTitle="Login History"
            pageSubtitle="Authentication activity across Magic Link, Google/GitHub OAuth, and VS Code PKCE."
        >
            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Email</th>
                            <th>Provider</th>
                            <th>Surface</th>
                            <th>Status</th>
                            <th>IP</th>
                            <th>Time</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(r => (
                            <tr key={r.id}>
                                <td>{r.email || "—"}</td>
                                <td className="qdb-mono">{r.provider}</td>
                                <td>{r.surface}</td>
                                <td>
                                    <span
                                        className={
                                            r.status === "success"
                                                ? "qdb-badge qdb-badge-green"
                                                : "qdb-badge qdb-badge-red"
                                        }
                                    >
                                        {r.status}
                                    </span>
                                </td>
                                <td className="qdb-mono">{r.ip_address || "—"}</td>
                                <td className="qdb-muted">{new Date(r.created_at).toISOString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
