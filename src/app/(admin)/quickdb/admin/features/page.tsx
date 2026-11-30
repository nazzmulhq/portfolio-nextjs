import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listPlanFeaturesMatrix } from "@src/lib/qdb/services/adminService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export default async function AdminFeaturesPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string }>;
}) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.features.manage");
    const matrix = await listPlanFeaturesMatrix();

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/features"
            pageTitle="Feature Flags & Entitlements"
            pageSubtitle="Toggle feature availability per plan with instant entitlement cache invalidation."
            okMessage={params.ok === "feature_toggled" ? "Feature flag updated & caches invalidated." : null}
        >
            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Plan</th>
                            <th>Feature Key</th>
                            <th>Limit</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {matrix.map(row => (
                            <tr key={row.id}>
                                <td className="uppercase">{row.plan_name}</td>
                                <td className="qdb-mono">{row.feature_key}</td>
                                <td>{row.limit_value ?? "Unlimited"}</td>
                                <td>
                                    <span
                                        className={
                                            toBool(row.is_enabled)
                                                ? "qdb-badge qdb-badge-green"
                                                : "qdb-badge qdb-badge-red"
                                        }
                                    >
                                        {toBool(row.is_enabled) ? "Enabled" : "Disabled"}
                                    </span>
                                </td>
                                <td>
                                    <form
                                        method="post"
                                        action={`/api/quickdb/admin/features/${row.id}/toggle`}
                                    >
                                        <input
                                            type="hidden"
                                            name="csrf_token"
                                            value={session.csrfToken}
                                        />
                                        <button type="submit" className="qdb-btn qdb-btn-secondary">
                                            {toBool(row.is_enabled) ? "Disable" : "Enable"}
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
