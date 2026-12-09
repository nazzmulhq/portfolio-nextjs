import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate } from "@src/components/quickdb-portal/format";
import { Badge, PageHeader, Panel, Readout, ReadoutCell, StatusBadge } from "@src/components/quickdb-portal/ui";
import { EXTENSION_TOOLS, PERMISSION_GROUPS, PLAN_PERMISSIONS, TOOL_CATEGORIES } from "@src/lib/qdb/catalog";
import { getPortalPolicy, requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { allowedToolIds } from "@src/lib/qdb/services/accessPolicyService";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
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
    const allowed = new Set(allowedToolIds(entitlements, policy));
    const toolCount = EXTENSION_TOOLS.filter(t => allowed.has(t.key)).length;
    const perks = (await listCustomFeatures()).filter(f => allowed.has(f.key));
    const status = (key: string) => {
        const val = features[key];
        return allowed.has(key) ? (
            <Badge tone="green">Included</Badge>
        ) : val?.gated === "not_started" ? (
            <Badge tone="amber">Opens {val.available_from?.slice(0, 10)}</Badge>
        ) : val?.gated === "ended" ? (
            <Badge tone="slate">Ended {val.available_until?.slice(0, 10)}</Badge>
        ) : val?.gated === "version" ? (
            <Badge tone="amber">Needs v{val.min_version}+</Badge>
        ) : (
            <Badge tone="slate">Not in your plan</Badge>
        );
    };
    const row = (item: { key: string; name: string; description: string }) => (
        <tr key={item.key}>
            <td>
                <div className="qdb-cell-main">{item.name}</div>
                {item.description && <div className="qdb-cell-sub">{item.description}</div>}
            </td>
            <td>{status(item.key)}</td>
        </tr>
    );
    const firstName = (session.user.name || "").split(" ")[0];

    return (
        <>
            <PageHeader
                title={firstName ? `Hi ${firstName}` : "Overview"}
                description="Your plan, devices and the QuickDB tools you can open in the extension."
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
                    label="Tools"
                    value={toolCount}
                    unit={`of ${EXTENSION_TOOLS.length}`}
                    note={toolCount === EXTENSION_TOOLS.length ? "Every tool included" : undefined}
                />
            </Readout>

            <div className="qdb-cols-side">
                <Panel
                    title="Your tools"
                    description="The extension unlocks exactly these tools and actions, from the access it receives each time it checks in."
                    flush
                >
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th scope="col">Tool</th>
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            {TOOL_CATEGORIES.map(category => (
                                <tbody key={category}>
                                    <tr className="qdb-table-group">
                                        <th scope="colgroup" colSpan={2}>
                                            {category}
                                        </th>
                                    </tr>
                                    {EXTENSION_TOOLS.filter(t => t.category === category).map(row)}
                                </tbody>
                            ))}
                            {PERMISSION_GROUPS.map(group => (
                                <tbody key={group}>
                                    <tr className="qdb-table-group">
                                        <th scope="colgroup" colSpan={2}>
                                            {group} <span className="qdb-hint">actions inside the tools</span>
                                        </th>
                                    </tr>
                                    {PLAN_PERMISSIONS.filter(p => p.group === group).map(row)}
                                </tbody>
                            ))}
                            {perks.length > 0 && (
                                <tbody>
                                    <tr className="qdb-table-group">
                                        <th scope="colgroup" colSpan={2}>
                                            Also included
                                        </th>
                                    </tr>
                                    {perks.map(row)}
                                </tbody>
                            )}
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
                            <dt>Designation</dt>
                            <dd>{session.user.designation || "—"}</dd>
                            <dt>Company</dt>
                            <dd>{session.user.onboardingMeta.organization || "—"}</dd>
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
