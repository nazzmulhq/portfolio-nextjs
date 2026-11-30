import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAdminDevices } from "@src/lib/qdb/services/adminService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export default async function AdminDevicesPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string }>;
}) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.devices.manage");
    const devices = await listAdminDevices();

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/devices"
            pageTitle="Devices & Active Sessions"
            pageSubtitle="Inspect connected VS Code devices and revoke compromised endpoints immediately."
            okMessage={params.ok === "device_revoked" ? "Device and refresh tokens revoked." : null}
        >
            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Device Name</th>
                            <th>Platform / Version</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {devices.map(d => (
                            <tr key={d.id}>
                                <td>{d.user_email}</td>
                                <td>{d.device_name}</td>
                                <td className="qdb-mono">
                                    {d.platform} · v{d.extension_version}
                                </td>
                                <td>
                                    <span
                                        className={
                                            toBool(d.is_active)
                                                ? "qdb-badge qdb-badge-green"
                                                : "qdb-badge qdb-badge-red"
                                        }
                                    >
                                        {toBool(d.is_active) ? "Active" : "Revoked"}
                                    </span>
                                </td>
                                <td>
                                    {toBool(d.is_active) && (
                                        <form
                                            method="post"
                                            action={`/api/quickdb/admin/devices/${d.id}/revoke`}
                                        >
                                            <input
                                                type="hidden"
                                                name="csrf_token"
                                                value={session.csrfToken}
                                            />
                                            <button type="submit" className="qdb-btn qdb-btn-danger">
                                                Revoke Device
                                            </button>
                                        </form>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {devices.length === 0 && (
                            <tr>
                                <td colSpan={5} className="qdb-muted">
                                    No VS Code devices registered yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
