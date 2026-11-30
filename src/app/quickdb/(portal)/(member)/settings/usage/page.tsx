import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getEffectiveEntitlements,
    getUserUsageSummary,
} from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export default async function SettingsUsagePage() {
    const session = await requireOnboardedPortalSession();
    const [entitlements, usage] = await Promise.all([
        getEffectiveEntitlements(session.user.id),
        getUserUsageSummary(session.user.id),
    ]);

    const aiFeature = entitlements.features.ai_generation;
    const aiUsed = aiFeature?.used_today ?? 0;
    const aiLimit = aiFeature?.daily_limit ?? 100;

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/usage"
            pageTitle="Usage & Quotas"
            pageSubtitle="Real-time daily and cumulative consumption across AI generation, devices, and storage."
        >
            <div className="qdb-grid-3">
                <div className="qdb-card">
                    <div className="qdb-muted">Daily AI Quota</div>
                    <div className="qdb-kpi-value">
                        {aiUsed} / {aiLimit}
                    </div>
                    <progress className="qdb-progress mt-3" value={aiUsed} max={Math.max(1, aiLimit)} />
                </div>
                <div className="qdb-card">
                    <div className="qdb-muted">Devices Active</div>
                    <div className="qdb-kpi-value">
                        {entitlements.device.active_devices_count} / {entitlements.device.device_limit}
                    </div>
                    <progress
                        className="qdb-progress mt-3"
                        value={entitlements.device.active_devices_count}
                        max={Math.max(1, entitlements.device.device_limit)}
                    />
                </div>
                <div className="qdb-card">
                    <div className="qdb-muted">Cloud Storage</div>
                    <div className="qdb-kpi-value">
                        {entitlements.storage.used_mb} / {entitlements.storage.limit_mb} MB
                    </div>
                    <progress
                        className="qdb-progress mt-3"
                        value={entitlements.storage.used_mb}
                        max={Math.max(1, entitlements.storage.limit_mb)}
                    />
                </div>
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Daily Consumption Log</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Feature Key</th>
                            <th>Requests</th>
                            <th>Tokens Used</th>
                        </tr>
                    </thead>
                    <tbody>
                        {usage.history.map(item => (
                            <tr key={`${item.periodDate}-${item.featureKey}`}>
                                <td className="qdb-mono">{item.periodDate}</td>
                                <td className="qdb-mono">{item.featureKey}</td>
                                <td>{item.requestCount}</td>
                                <td>{item.tokensUsed}</td>
                            </tr>
                        ))}
                        {usage.history.length === 0 && (
                            <tr>
                                <td colSpan={4} className="qdb-muted">
                                    No metered usage recorded yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
