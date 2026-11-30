import { notFound } from "next/navigation";
import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { getAdminUserDetail } from "@src/lib/qdb/services/adminService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
    params,
    searchParams,
}: {
    params: Promise<{ userId: string }>;
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const { userId } = await params;
    const query = await searchParams;
    const session = await requireAdminPortalSession("admin.users.read");
    const detail = await getAdminUserDetail(userId);
    if (!detail) {
        notFound();
    }

    const { user, devices, subscriptions, entitlements, availableRoles } = detail;

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/users"
            pageTitle={user.name || user.email}
            pageSubtitle={`User ID: ${user.id} · Roles: ${user.roles.join(", ") || "user"}`}
            okMessage={query.ok ? `Action completed: ${query.ok}` : null}
            errorMessage={query.error || null}
        >
            <div className="qdb-grid-2">
                <div className="qdb-card qdb-form-stack">
                    <h2 className="qdb-h2">Account Governance</h2>
                    <div className="text-sm text-slate-300">
                        <div>Email: {user.email}</div>
                        <div>Designation: {user.designation || "—"}</div>
                        <div>Onboarded: {user.onboardingCompleted ? "Yes" : "No"}</div>
                        <div>Status: {user.isActive ? "Active" : "Suspended"}</div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {user.isActive ? (
                            <form method="post" action={`/api/quickdb/admin/users/${user.id}/suspend`}>
                                <input type="hidden" name="csrf_token" value={session.csrfToken} />
                                <button type="submit" className="qdb-btn qdb-btn-danger">
                                    Suspend User
                                </button>
                            </form>
                        ) : (
                            <form method="post" action={`/api/quickdb/admin/users/${user.id}/activate`}>
                                <input type="hidden" name="csrf_token" value={session.csrfToken} />
                                <button type="submit" className="qdb-btn qdb-btn-primary">
                                    Activate User
                                </button>
                            </form>
                        )}

                        <form method="post" action={`/api/quickdb/admin/users/${user.id}/revoke-all`}>
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <button type="submit" className="qdb-btn qdb-btn-secondary">
                                Revoke All Sessions &amp; Devices
                            </button>
                        </form>
                    </div>
                </div>

                <div className="qdb-card qdb-form-stack">
                    <h2 className="qdb-h2">RBAC Role &amp; Plan Override</h2>

                    <form
                        method="post"
                        action={`/api/quickdb/admin/users/${user.id}/role`}
                        className="flex gap-2 items-end"
                    >
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        <div className="flex-1">
                            <label htmlFor="role_code" className="qdb-label">
                                Assign RBAC Role
                            </label>
                            <select id="role_code" name="role_code" className="qdb-select">
                                {availableRoles.map(r => (
                                    <option key={r.id} value={r.code}>
                                        {r.name} ({r.code})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button type="submit" className="qdb-btn qdb-btn-secondary">
                            Assign Role
                        </button>
                    </form>

                    <form
                        method="post"
                        action={`/api/quickdb/admin/users/${user.id}/change-plan`}
                        className="flex gap-2 items-end"
                    >
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        <div className="flex-1">
                            <label htmlFor="plan_code" className="qdb-label">
                                Override Subscription Plan
                            </label>
                            <select id="plan_code" name="plan_code" className="qdb-select">
                                <option value="free">Free</option>
                                <option value="pro">Pro</option>
                                <option value="enterprise">Enterprise</option>
                            </select>
                        </div>
                        <button type="submit" className="qdb-btn qdb-btn-primary">
                            Apply Plan
                        </button>
                    </form>
                </div>
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Registered Devices ({devices.length})</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Device</th>
                            <th>Platform</th>
                            <th>Version</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {devices.map(d => (
                            <tr key={d.id}>
                                <td>{d.device_name}</td>
                                <td>{d.platform}</td>
                                <td className="qdb-mono">{d.extension_version}</td>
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
                                                Revoke
                                            </button>
                                        </form>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="qdb-grid-2">
                <div className="qdb-card qdb-table-wrap">
                    <h2 className="qdb-h2">Subscriptions</h2>
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Plan</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {subscriptions.map(s => (
                                <tr key={s.id}>
                                    <td className="uppercase">{s.plan_code}</td>
                                    <td>{s.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="qdb-card qdb-table-wrap">
                    <h2 className="qdb-h2">User Entitlements</h2>
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Feature</th>
                                <th>Enabled</th>
                                <th>Limit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entitlements.map(e => (
                                <tr key={e.feature_key}>
                                    <td className="qdb-mono">{e.feature_key}</td>
                                    <td>{toBool(e.is_enabled) ? "Yes" : "No"}</td>
                                    <td>{e.limit_value ?? "Unlimited"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </PortalShell>
    );
}
