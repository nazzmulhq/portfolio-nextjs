import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatNumber } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import { featureLabel } from "@src/components/quickdb-portal/PlanCard";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import { Badge, EmptyRow, PageHeader, Panel, Readout, ReadoutCell, StatusBadge } from "@src/components/quickdb-portal/ui";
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
    const { subscription, device, features } = entitlements;
    const ai = features.ai_generation;
    const firstName = (session.user.name || "").split(" ")[0];
    const featureRows = Object.entries(features)
        .filter(([key]) => key !== "voice_assistant")
        .sort(([a], [b]) => a.localeCompare(b));
    const hasConnectedDevice = device.active_devices_count > 0;

    return (
        <>
            <PageHeader
                title={firstName ? `Hi ${firstName}` : "Overview"}
                description="Your plan, devices and today's usage across the QuickDB extension and web portal."
                actions={
                    <>
                        <Link
                            href={hasConnectedDevice ? "/quickdb/settings/security" : "/quickdb/get-started/install"}
                            className={`qdb-btn ${hasConnectedDevice ? "qdb-btn-secondary" : "qdb-btn-primary"}`}
                        >
                            {hasConnectedDevice ? "Manage devices" : "Connect VS Code"}
                        </Link>
                        {plansVisible && (
                            <Link href="/quickdb/settings/billing" className="qdb-btn qdb-btn-secondary">
                                {subscription.isPaid ? "Manage plan" : "See plans"}
                            </Link>
                        )}
                    </>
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
            </Readout>

            <div className="qdb-cols-side">
                <Panel
                    title="Workspace features"
                    description="What your current access includes and how much of each daily allowance you have used."
                    flush
                >
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>Feature</th>
                                    <th>Status</th>
                                    <th className="qdb-num">Daily usage</th>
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
                                {featureRows.length === 0 && (
                                    <EmptyRow colSpan={3} title="No feature information available">
                                        Refresh this page or contact your workspace administrator.
                                    </EmptyRow>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Panel>

                <div className="qdb-stack">
                    <Panel
                        title={hasConnectedDevice ? "Your devices" : "Connect VS Code"}
                        description={
                            hasConnectedDevice
                                ? `${device.active_devices_count} active ${device.active_devices_count === 1 ? "device" : "devices"} linked to your account.`
                                : "Use your QuickDB account in the VS Code extension."
                        }
                        actions={
                            <Link
                                href={hasConnectedDevice ? "/quickdb/settings/security" : "/quickdb/get-started/install"}
                                className="qdb-btn qdb-btn-ghost qdb-btn-sm"
                            >
                                {hasConnectedDevice ? "Manage" : "Installation guide"}
                            </Link>
                        }
                    >
                        {hasConnectedDevice ? (
                            <div className="qdb-dashboard-connected">
                                <span className="qdb-dashboard-connected-icon">
                                    <Icon name="check" />
                                </span>
                                <p>
                                    Manage your device links and sign-in security from your account settings.
                                </p>
                            </div>
                        ) : (
                            <ol className="qdb-ol">
                                <li>Install QuickDB from the VS Code marketplace.</li>
                                <li>Run “QuickDB: Sign in” from the command palette.</li>
                                <li>Confirm in the browser tab to finish connecting.</li>
                            </ol>
                        )}
                    </Panel>
                    <Panel
                        title="Profile"
                        actions={
                            <Link href="/quickdb/settings/account" className="qdb-btn qdb-btn-ghost qdb-btn-sm">
                                Edit
                            </Link>
                        }
                    >
                        <div className="qdb-profile-photo qdb-profile-photo-compact">
                            <ProfileAvatar
                                name={session.user.name || session.user.email}
                                avatarUrl={session.user.avatarUrl}
                            />
                            <strong>{session.user.name || session.user.email}</strong>
                        </div>
                        <dl className="qdb-spec">
                            <dt>Email</dt>
                            <dd>{session.user.email}</dd>
                            <dt>Name</dt>
                            <dd>{session.user.name || "—"}</dd>
                            <dt>Job title</dt>
                            <dd>{session.user.designation || "—"}</dd>
                            <dt>Organization</dt>
                            <dd>{session.user.onboardingMeta.organization || "—"}</dd>
                            <dt>Member since</dt>
                            <dd>{formatDate(session.user.createdAt)}</dd>
                            <dt>Two-factor</dt>
                            <dd>
                                <Link href="/quickdb/settings/security" className="qdb-dashboard-security-link">
                                    <Badge tone={session.user.mfaEnabled ? "green" : "amber"}>
                                        {session.user.mfaEnabled ? "On" : "Off"}
                                    </Badge>
                                </Link>
                            </dd>
                        </dl>
                    </Panel>
                </div>
            </div>
        </>
    );
}
