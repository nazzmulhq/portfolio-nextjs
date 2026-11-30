import type { Metadata } from "next";
import { formatNumber, formatStorage } from "@src/components/quickdb-portal/format";
import { featureLabel } from "@src/components/quickdb-portal/PlanCard";
import { EmptyRow, PageHeader, Panel, Readout, ReadoutCell } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getEffectiveEntitlements,
    getUserUsageSummary,
} from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Usage & limits" };

export default async function SettingsUsagePage() {
    const session = await requireOnboardedPortalSession();
    const [entitlements, usage] = await Promise.all([
        getEffectiveEntitlements(session.user.id),
        getUserUsageSummary(session.user.id),
    ]);
    const ai = entitlements.features.ai_generation;

    return (
        <>
            <PageHeader
                title="Usage & limits"
                description="Daily limits reset at midnight UTC. Device and storage limits come from your plan."
            />
            <Readout label="Usage against limits">
                <ReadoutCell
                    label="AI requests today"
                    value={formatNumber(ai?.used_today ?? 0)}
                    unit={typeof ai?.daily_limit === "number" ? `of ${formatNumber(ai.daily_limit)}` : undefined}
                    meter={typeof ai?.daily_limit === "number" ? { value: ai.used_today ?? 0, max: ai.daily_limit } : undefined}
                    note={ai?.enabled ? undefined : "Not included in your plan"}
                />
                <ReadoutCell
                    label="Active devices"
                    value={entitlements.device.active_devices_count}
                    unit={`of ${entitlements.device.device_limit}`}
                    meter={{
                        value: entitlements.device.active_devices_count,
                        max: entitlements.device.device_limit,
                    }}
                />
                <ReadoutCell
                    label="Cloud storage"
                    value={formatStorage(Math.round(entitlements.storage.used_mb))}
                    unit={`of ${formatStorage(entitlements.storage.limit_mb)}`}
                    meter={{ value: entitlements.storage.used_mb, max: entitlements.storage.limit_mb }}
                />
                <ReadoutCell
                    label="Tokens, last 60 days"
                    value={formatNumber(usage.tokensTotal)}
                    note={`${formatNumber(usage.requestsTotal)} requests`}
                />
            </Readout>

            <Panel title="Daily history" description="The most recent 60 days with activity." flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Feature</th>
                                <th className="qdb-num">Requests</th>
                                <th className="qdb-num">Tokens</th>
                            </tr>
                        </thead>
                        <tbody>
                            {usage.history.map(item => (
                                <tr key={`${item.periodDate}-${item.featureKey}`}>
                                    <td className="qdb-data">{item.periodDate}</td>
                                    <td>{featureLabel(item.featureKey)}</td>
                                    <td className="qdb-num">{formatNumber(item.requestCount)}</td>
                                    <td className="qdb-num">{formatNumber(item.tokensUsed)}</td>
                                </tr>
                            ))}
                            {usage.history.length === 0 && (
                                <EmptyRow colSpan={4} title="No usage yet">
                                    Requests from the extension and AI assistant show up here.
                                </EmptyRow>
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
