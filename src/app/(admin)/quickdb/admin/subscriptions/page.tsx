import Link from "next/link";
import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAdminSubscriptions } from "@src/lib/qdb/services/adminService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
    const session = await requireAdminPortalSession("admin.subscriptions.manage");
    const [plans, subs] = await Promise.all([listActivePlans(), listAdminSubscriptions()]);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/subscriptions"
            pageTitle="Subscriptions & Plans"
            pageSubtitle="Authoritative plan catalog and live subscriber statuses."
        >
            <div className="qdb-grid-3">
                {plans.map(p => (
                    <div key={p.id} className="qdb-card">
                        <div className="flex items-center justify-between">
                            <h2 className="qdb-h2 mb-0">{p.name}</h2>
                            <span className="qdb-badge qdb-badge-green">
                                ${(p.priceCents / 100).toFixed(2)}/{p.billingInterval}
                            </span>
                        </div>
                        <p className="qdb-muted mt-2">
                            Devices: {p.deviceLimit} · Storage: {p.storageLimitMb} MB
                        </p>
                    </div>
                ))}
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Subscriber Ledger</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Plan</th>
                            <th>Status</th>
                            <th>Manage</th>
                        </tr>
                    </thead>
                    <tbody>
                        {subs.map(s => (
                            <tr key={s.id}>
                                <td>{s.user_email}</td>
                                <td className="uppercase">{s.plan_name}</td>
                                <td>
                                    <span className="qdb-badge qdb-badge-green">{s.status}</span>
                                </td>
                                <td>
                                    <Link
                                        href={`/quickdb/admin/users/${s.user_id}`}
                                        className="qdb-btn qdb-btn-secondary"
                                    >
                                        Change Plan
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
