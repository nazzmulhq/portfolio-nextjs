import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CopyButton from "@src/components/quickdb-portal/client/CopyButton";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatRelative } from "@src/components/quickdb-portal/format";
import { featureLabel } from "@src/components/quickdb-portal/PlanCard";
import { Badge, CsrfInput, EmptyRow, Field, PageHeader, Panel, StatusBadge } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { getAdminUserDetail } from "@src/lib/qdb/services/adminService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { hasAdminAccess, toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "User" };

export default async function AdminUserDetailPage({ params, searchParams }: PageProps<"/quickdb/admin/users/[userId]">) {
    const { userId } = await params;
    const query = await searchParams;
    const session = await requireAdminPortalSession("admin.users.read");
    const [detail, plans] = await Promise.all([getAdminUserDetail(userId), listActivePlans()]);
    if (!detail) notFound();

    const { user, devices, subscriptions, entitlements, availableRoles } = detail;
    const isSelf = user.id === session.user.id;
    const canManageUsers = hasAdminAccess(session.user, "admin.users.manage");
    const canManagePlans = hasAdminAccess(session.user, "admin.subscriptions.manage");
    const canManageDevices = hasAdminAccess(session.user, "admin.devices.manage");
    const actorIsSuper = session.user.roles.includes("super_admin");
    const currentRole = user.roles.find(r => r !== "user") ?? user.roles[0] ?? "user";
    const running = subscriptions.find(s => s.status === "active" || s.status === "trialing");
    const base = `/api/quickdb/admin/users/${user.id}`;

    return (
        <>
            <PageHeader
                title={user.name || user.email}
                eyebrow="Admin console"
                description={user.name ? user.email : undefined}
                crumbs={[{ href: "/quickdb/admin/users", label: "Users" }]}
                actions={
                    <>
                        {user.isActive ? <StatusBadge status="active" /> : <StatusBadge status="suspended" />}
                        {!user.onboardingCompleted && <Badge tone="amber">Onboarding</Badge>}
                        {user.mfaEnabled && <Badge tone="green">2FA on</Badge>}
                    </>
                }
            />
            <Flash ok={firstParam(query.ok) ?? null} error={firstParam(query.error) ?? null} />

            <div className="qdb-cols">
                <Panel title="Account">
                    <dl className="qdb-spec">
                        <dt>Role</dt>
                        <dd>{user.roles.join(", ") || "user"}</dd>
                        <dt>Job title</dt>
                        <dd>{user.designation || "—"}</dd>
                        <dt>Organization</dt>
                        <dd>{user.onboardingMeta.organization || "—"}</dd>
                        <dt>Joined</dt>
                        <dd>{formatDate(user.createdAt)}</dd>
                        <dt>Terms</dt>
                        <dd>{user.termsAcceptedAt ? formatDate(user.termsAcceptedAt) : "Not accepted"}</dd>
                    </dl>
                    <div className="qdb-btn-row">
                        <CopyButton text={user.id} label="Copy user ID" />
                    </div>
                </Panel>

                <div className="qdb-stack">
                    {canManageUsers && !isSelf && (
                        <Panel title="Role" description="Replaces the current role. Only super admins can grant or remove admin roles.">
                            <form method="post" action={`${base}/role`} className="qdb-form">
                                <CsrfInput token={session.csrfToken} />
                                <Field label="Role" htmlFor="role_code">
                                    <select id="role_code" name="role_code" defaultValue={currentRole} className="qdb-select">
                                        {availableRoles
                                            .filter(r => actorIsSuper || !["super_admin", "admin"].includes(r.code))
                                            .map(r => (
                                                <option key={r.id} value={r.code}>
                                                    {r.name}
                                                </option>
                                            ))}
                                    </select>
                                </Field>
                                <div>
                                    <SubmitButton variant="secondary" pendingLabel="Saving">
                                        Save role
                                    </SubmitButton>
                                </div>
                            </form>
                        </Panel>
                    )}

                    {canManagePlans && (
                        <Panel
                            title="Grant a plan"
                            description={
                                running
                                    ? `Currently on ${running.plan_name}. Granting replaces it without charging the member.`
                                    : "Granted plans are free for the member and skip checkout."
                            }
                        >
                            <form method="post" action={`${base}/change-plan`} className="qdb-form">
                                <CsrfInput token={session.csrfToken} />
                                <div className="qdb-form-grid">
                                    <Field label="Plan" htmlFor="plan_code">
                                        <select
                                            id="plan_code"
                                            name="plan_code"
                                            defaultValue={running?.plan_code ?? plans[0]?.code}
                                            className="qdb-select"
                                        >
                                            {plans.map(p => (
                                                <option key={p.code} value={p.code}>
                                                    {p.name}
                                                    {p.isPublic ? "" : " (hidden)"}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Field label="For" htmlFor="duration">
                                        <select id="duration" name="duration" defaultValue="never" className="qdb-select">
                                            <option value="30">30 days</option>
                                            <option value="90">90 days</option>
                                            <option value="365">1 year</option>
                                            <option value="never">No end date</option>
                                        </select>
                                    </Field>
                                </div>
                                <div>
                                    <SubmitButton pendingLabel="Granting">Grant plan</SubmitButton>
                                </div>
                            </form>
                        </Panel>
                    )}
                </div>
            </div>

            <Panel title="Subscriptions" flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Plan</th>
                                <th>Status</th>
                                <th>Period ends</th>
                            </tr>
                        </thead>
                        <tbody>
                            {subscriptions.map(s => (
                                <tr key={s.id}>
                                    <td>
                                        <div className="qdb-cell-main">{s.plan_name}</div>
                                        <div className="qdb-cell-sub qdb-data">{s.plan_code}</div>
                                    </td>
                                    <td>
                                        <StatusBadge status={s.status} />
                                        {toBool(s.cancel_at_period_end) && <Badge tone="amber">Ends at period end</Badge>}
                                    </td>
                                    <td>{formatDate(s.current_period_end)}</td>
                                </tr>
                            ))}
                            {subscriptions.length === 0 && <EmptyRow colSpan={3} title="No subscriptions" />}
                        </tbody>
                    </table>
                </div>
            </Panel>

            <div className="qdb-cols">
                <Panel title={`Devices (${devices.filter(d => toBool(d.is_active)).length} active)`} flush>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <tbody>
                                {devices.map(d => (
                                    <tr key={d.id}>
                                        <td>
                                            <div className="qdb-cell-main">{d.device_name}</div>
                                            <div className="qdb-cell-sub">
                                                {d.platform}, extension {d.extension_version}, seen {formatRelative(d.last_seen_at)}
                                            </div>
                                        </td>
                                        <td className="qdb-actions">
                                            {toBool(d.is_active) ? (
                                                canManageDevices && (
                                                    <form
                                                        method="post"
                                                        action={`/api/quickdb/admin/devices/${d.id}/revoke`}
                                                        className="qdb-inline-form"
                                                    >
                                                        <CsrfInput token={session.csrfToken} />
                                                        <input type="hidden" name="return_to" value={`/quickdb/admin/users/${user.id}`} />
                                                        <SubmitButton variant="danger" size="sm" confirmLabel="Confirm revoke" pendingLabel="Revoking">
                                                            Revoke
                                                        </SubmitButton>
                                                    </form>
                                                )
                                            ) : (
                                                <Badge tone="red">Revoked</Badge>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {devices.length === 0 && <EmptyRow colSpan={2} title="No devices" />}
                            </tbody>
                        </table>
                    </div>
                </Panel>

                <Panel title="Effective features" flush>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <tbody>
                                {entitlements.map(e => (
                                    <tr key={e.feature_key}>
                                        <td>
                                            <div className="qdb-cell-main">{featureLabel(e.feature_key)}</div>
                                            <div className="qdb-cell-sub">from {e.source.replace("_", " ")}</div>
                                        </td>
                                        <td>
                                            {toBool(e.is_enabled) ? <Badge tone="green">On</Badge> : <Badge tone="slate">Off</Badge>}
                                        </td>
                                        <td className="qdb-num">{e.limit_value ?? "No limit"}</td>
                                    </tr>
                                ))}
                                {entitlements.length === 0 && <EmptyRow colSpan={3} title="No features yet" />}
                            </tbody>
                        </table>
                    </div>
                </Panel>
            </div>

            {canManageUsers && !isSelf && (
                <Panel
                    title="Access"
                    description="Suspending signs the user out of the portal and every device, and blocks new sign-ins."
                    tone="danger"
                >
                    <div className="qdb-btn-row">
                        {user.isActive ? (
                            <form method="post" action={`${base}/suspend`} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <SubmitButton variant="danger" confirmLabel="Click again to suspend" pendingLabel="Suspending">
                                    Suspend user
                                </SubmitButton>
                            </form>
                        ) : (
                            <form method="post" action={`${base}/activate`} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <SubmitButton pendingLabel="Reactivating">Reactivate user</SubmitButton>
                            </form>
                        )}
                        <form method="post" action={`${base}/revoke-all`} className="qdb-inline-form">
                            <CsrfInput token={session.csrfToken} />
                            <SubmitButton variant="secondary" confirmLabel="Confirm sign-out" pendingLabel="Signing out">
                                Sign out of all sessions
                            </SubmitButton>
                        </form>
                    </div>
                </Panel>
            )}
        </>
    );
}
