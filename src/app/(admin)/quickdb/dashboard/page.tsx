import Link from "next/link";
import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getEffectiveEntitlements,
    getUserUsageSummary,
} from "@src/lib/qdb/services/entitlementService";
import { listUserDevices } from "@src/lib/qdb/services/sessionService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export default async function QuickDbDashboardPage({
    searchParams,
}: {
    searchParams: Promise<{ welcome?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const [entitlements, usage, devices] = await Promise.all([
        getEffectiveEntitlements(session.user.id),
        getUserUsageSummary(session.user.id),
        listUserDevices(session.user.id),
    ]);

    const activeDevices = devices.filter(d => toBool(d.is_active));

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/dashboard"
            pageTitle="Workspace Dashboard"
            pageSubtitle="Overview of your active subscription, extension devices, and feature entitlements."
            okMessage={params.welcome === "1" ? "Onboarding completed. Your workspace is ready!" : null}
            errorMessage={
                params.error === "forbidden"
                    ? "You do not have administrator permissions for that section."
                    : null
            }
        >
            <div className="qdb-grid-4">
                <div className="qdb-card">
                    <div className="qdb-muted">Active Plan</div>
                    <div className="qdb-kpi-value uppercase">{entitlements.subscription.planName}</div>
                    <span className="qdb-badge qdb-badge-green mt-2">
                        {entitlements.subscription.status}
                    </span>
                </div>

                <div className="qdb-card">
                    <div className="qdb-muted">Connected Devices</div>
                    <div className="qdb-kpi-value">
                        {activeDevices.length} / {entitlements.device.device_limit}
                    </div>
                    <Link
                        href="/quickdb/admin/settings/security"
                        className="text-xs text-emerald-400 mt-2 inline-block"
                    >
                        Manage devices →
                    </Link>
                </div>

                <div className="qdb-card">
                    <div className="qdb-muted">Requests Today</div>
                    <div className="qdb-kpi-value">{usage.requestsToday}</div>
                    <div className="text-xs text-slate-400 mt-2">
                        Total tokens: {usage.tokensToday}
                    </div>
                </div>

                <div className="qdb-card">
                    <div className="qdb-muted">Cloud Storage</div>
                    <div className="qdb-kpi-value">
                        {entitlements.storage.used_mb} / {entitlements.storage.limit_mb} MB
                    </div>
                    <Link
                        href="/quickdb/admin/settings/data/storage"
                        className="text-xs text-emerald-400 mt-2 inline-block"
                    >
                        Manage storage →
                    </Link>
                </div>
            </div>

            <div className="qdb-card">
                <h2 className="qdb-h2">Server-Enforced Feature Entitlements</h2>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Feature Key</th>
                                <th>Status</th>
                                <th>Daily Quota</th>
                                <th>Source</th>
                            </tr>
                        </thead>
                        <tbody>
                            {Object.entries(entitlements.features).map(([key, val]) => (
                                <tr key={key}>
                                    <td className="qdb-mono">{key}</td>
                                    <td>
                                        <span
                                            className={
                                                val.enabled
                                                    ? "qdb-badge qdb-badge-green"
                                                    : "qdb-badge qdb-badge-slate"
                                            }
                                        >
                                            {val.enabled ? "Enabled" : "Locked"}
                                        </span>
                                    </td>
                                    <td>
                                        {typeof val.daily_limit === "number"
                                            ? `${val.used_today ?? 0} / ${val.daily_limit}`
                                            : "Unlimited"}
                                    </td>
                                    <td className="qdb-muted">{val.source || "plan"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="qdb-card">
                <h2 className="qdb-h2">Profile &amp; Compliance Summary</h2>
                <div className="qdb-grid-2">
                    <div>
                        <div className="qdb-muted">Full Name</div>
                        <div className="text-sm font-semibold mt-1">{session.user.name || "—"}</div>
                    </div>
                    <div>
                        <div className="qdb-muted">Role / Designation</div>
                        <div className="text-sm font-semibold mt-1">
                            {session.user.designation || "—"}
                        </div>
                    </div>
                    <div>
                        <div className="qdb-muted">Terms Accepted</div>
                        <div className="text-sm mt-1">
                            {session.user.termsVersion || "v1.0"} ·{" "}
                            {session.user.termsAcceptedAt
                                ? new Date(session.user.termsAcceptedAt).toLocaleDateString()
                                : "Pending"}
                        </div>
                    </div>
                    <div>
                        <div className="qdb-muted">Billing &amp; Plan</div>
                        <Link
                            href="/quickdb/admin/settings/billing"
                            className="text-sm text-emerald-400 mt-1 inline-block"
                        >
                            Upgrade or manage billing →
                        </Link>
                    </div>
                </div>
            </div>
        </PortalShell>
    );
}
