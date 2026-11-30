import Link from "next/link";
import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAdminUsers } from "@src/lib/qdb/services/adminService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; sort?: string }>;
}) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.users.read");
    const users = await listAdminUsers({ search: params.q, sort: params.sort });

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/users"
            pageTitle="Users & RBAC Roles"
            pageSubtitle="Inspect accounts, onboarding compliance, subscriptions, and status."
        >
            <form method="get" action="/quickdb/admin/users" className="qdb-card flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-48">
                    <label htmlFor="q" className="qdb-label">
                        Search Email or Name
                    </label>
                    <input
                        id="q"
                        name="q"
                        defaultValue={params.q || ""}
                        placeholder="user@example.com"
                        className="qdb-input"
                    />
                </div>
                <div>
                    <label htmlFor="sort" className="qdb-label">
                        Sort By
                    </label>
                    <select
                        id="sort"
                        name="sort"
                        defaultValue={params.sort || "created_at"}
                        className="qdb-select"
                    >
                        <option value="created_at">Newest First</option>
                        <option value="updated_at">Recently Updated</option>
                        <option value="email">Email (A-Z)</option>
                        <option value="name">Name (A-Z)</option>
                    </select>
                </div>
                <button type="submit" className="qdb-btn qdb-btn-primary">
                    Filter
                </button>
            </form>

            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Designation</th>
                            <th>Onboarding</th>
                            <th>Plan</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u.id}>
                                <td>
                                    <div className="font-semibold text-slate-100">{u.name || "—"}</div>
                                    <div className="qdb-muted">{u.email}</div>
                                </td>
                                <td>{u.designation || "—"}</td>
                                <td>
                                    <span
                                        className={
                                            toBool(u.onboarding_completed)
                                                ? "qdb-badge qdb-badge-green"
                                                : "qdb-badge qdb-badge-amber"
                                        }
                                    >
                                        {toBool(u.onboarding_completed) ? "Completed" : "Pending"}
                                    </span>
                                </td>
                                <td>
                                    <span className="qdb-badge qdb-badge-slate uppercase">
                                        {u.plan_code || "none"} ({u.sub_status || "—"})
                                    </span>
                                </td>
                                <td>
                                    <span
                                        className={
                                            toBool(u.is_active)
                                                ? "qdb-badge qdb-badge-green"
                                                : "qdb-badge qdb-badge-red"
                                        }
                                    >
                                        {toBool(u.is_active) ? "Active" : "Suspended"}
                                    </span>
                                </td>
                                <td>
                                    <Link
                                        href={`/quickdb/admin/users/${u.id}`}
                                        className="qdb-btn qdb-btn-secondary"
                                    >
                                        Manage
                                    </Link>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
