import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatNumber, formatStorage } from "@src/components/quickdb-portal/format";
import { featureLabel } from "@src/components/quickdb-portal/PlanCard";
import { Badge, PageHeader, Panel, Readout, ReadoutCell, StatusBadge } from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getEffectiveEntitlements } from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Overview" };

export default async function QuickDbDashboardPage({ searchParams }: PageProps<"/quickdb/dashboard">) {
    const params = await searchParams;
    const [session, policy] = await Promise.all([requireOnboardedPortalSession(), getPortalPolicy()]);
    const entitlements = await getEffectiveEntitlements(session.user.id);
    const plansVisible = plansVisibleToMembers(policy);
    const { subscription, device, storage, features } = entitlements;
    const ai = features.ai_generation;
    const firstName = (session.user.name || "").split(" ")[0];
    const featureRows = Object.entries(features).sort(([a], [b]) => a.localeCompare(b));

    return (
        <>
            <PageHeader
                title={firstName ? `Hi ${firstName}` : "Overview"}
                description="Your plan, devices and today's usage across the QuickDB extension and web portal."
                actions={
                    plansVisible && (
                        <Link href="/quickdb/settings/billing" className="qdb-btn qdb-btn-secondary">
                            {subscription.isPaid ? "Manage plan" : "See plans"}
                        </Link>
                    )
                }
            />
            <Flash
                ok={firstParam(params.welcome) === "1" ? "Your workspace is ready. Sign in from VS Code to start querying." : null}
                error={firstParam(params.error) ?? null}
            />

            <Readout label="Account summary">
                {plansVisible ? (
                    <ReadoutCell
                        label="Plan"
                        value={subscription.planName}
                        note={
                            subscription.cancelAtPeriodEnd
                                ? `Ends ${formatDate(subscription.expiresAt)}`
                                : <StatusBadge status={subscription.status} />
                        }
                    />
                ) : (
                    <ReadoutCell label="Account" value="Active" note={`Member since ${formatDate(session.user.createdAt)}`} />
                )}
                <ReadoutCell
                    label="Devices"
                    value={device.active_devices_count}
                    unit={`of ${device.device_limit}`}
                    meter={{ value: device.active_devices_count, max: device.device_limit }}
                />
                <ReadoutCell
                    label="AI requests today"
                    value={formatNumber(ai?.used_today ?? 0)}
                    unit={typeof ai?.daily_limit === "number" ? `of ${formatNumber(ai.daily_limit)}` : undefined}
                    meter={
                        typeof ai?.daily_limit === "number" ? { value: ai.used_today ?? 0, max: ai.daily_limit } : undefined
                    }
                    note={ai && !ai.enabled ? "Not included" : undefined}
                />
                <ReadoutCell
                    label="Cloud storage"
                    value={formatStorage(Math.round(storage.used_mb))}
                    unit={`of ${formatStorage(storage.limit_mb)}`}
                    meter={{ value: storage.used_mb, max: storage.limit_mb }}
                />
            </Readout>

            <div className="qdb-cols-side">
                <Panel
                    title="Your features"
                    description="Checked by the server on every request, so these match what the extension can do."
                    flush
                >
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>Feature</th>
                                    <th>Status</th>
                                    <th className="qdb-num">Used today</th>
                                </tr>
                            </thead>
                            <tbody>
                                {featureRows.map(([key, val]) => (
                                    <tr key={key}>
                                        <td>
                                            <div className="qdb-cell-main">{featureLabel(key)}</div>
                                            <div className="qdb-cell-sub qdb-data">{key}</div>
                                        </td>
                                        <td>
                                            {val.enabled ? (
                                                <Badge tone="green">Included</Badge>
                                            ) : val.gated === "not_started" ? (
                                                <Badge tone="amber">Opens {val.available_from?.slice(0, 10)}</Badge>
                                            ) : val.gated === "ended" ? (
                                                <Badge tone="slate">Ended {val.available_until?.slice(0, 10)}</Badge>
                                            ) : val.gated === "version" ? (
                                                <Badge tone="amber">Needs v{val.min_version}+</Badge>
                                            ) : (
                                                <Badge tone="slate">Not included</Badge>
                                            )}
                                        </td>
                                        <td className="qdb-num">
                                            {typeof val.daily_limit === "number"
                                                ? `${formatNumber(val.used_today ?? 0)} / ${formatNumber(val.daily_limit)}`
                                                : val.enabled
                                                  ? "No limit"
                                                  : "—"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Panel>

                <div className="qdb-stack">
                    <Panel title="Connect VS Code">
                        <ol className="qdb-ol">
                            <li>Install the QuickDB extension from the VS Code marketplace.</li>
                            <li>Run “QuickDB: Sign in” from the command palette.</li>
                            <li>Confirm in the browser tab that opens. You&apos;re signed in on both.</li>
                        </ol>
                    </Panel>
                    <Panel
                        title="Profile"
                        actions={
                            <Link href="/quickdb/settings/account" className="qdb-btn qdb-btn-ghost qdb-btn-sm">
                                Edit
                            </Link>
                        }
                    >
                        <dl className="qdb-spec">
                            <dt>Name</dt>
                            <dd>{session.user.name || "—"}</dd>
                            <dt>Role</dt>
                            <dd>{session.user.designation || "—"}</dd>
                            <dt>Member since</dt>
                            <dd>{formatDate(session.user.createdAt)}</dd>
                            <dt>Two-factor</dt>
                            <dd>{session.user.mfaEnabled ? "On" : "Off"}</dd>
                        </dl>
                    </Panel>
                </div>
            </div>
        </>
    );
}
