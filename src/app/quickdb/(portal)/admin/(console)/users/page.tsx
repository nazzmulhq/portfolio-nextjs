import type { Metadata } from "next";
import Link from "next/link";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatMoney, formatNumber, formatRelative, humanize } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import {
    Badge,
    Card,
    CsrfInput,
    EmptyRow,
    Field,
    FilterChips,
    Kpi,
    PageHeader,
    SearchForm,
    StatusBadge,
    Tag,
    withQuery,
} from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_HOME, adminUserPath } from "@src/lib/qdb/portalPaths";
import {
    getAdminUserDetail,
    getBillingOverview,
    listSubscribersPage,
    parseSubscriberStatus,
    type BillingOverview,
    type SubscriberListItem,
} from "@src/lib/qdb/services/adminService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { hasAdminAccess, toBool, type WebSessionContext } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Users & billing" };

const STATUS_CHIPS: { id: string; label: string }[] = [
    { id: "", label: "All" },
    { id: "active", label: "Active" },
    { id: "trialing", label: "Trialing" },
    { id: "past_due", label: "Past due" },
    { id: "suspended", label: "Suspended" },
    { id: "staff", label: "Staff" },
];

const ROLE_LABELS: Record<string, string> = {
    super_admin: "Super admin",
    admin: "Admin",
    support: "Support",
    user: "Member",
};

function percent(value: number | null): string {
    return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function plural(n: number, noun: string): string {
    return `${formatNumber(n)} ${noun}${n === 1 ? "" : "s"}`;
}

function money(cents: number, currency: string): string {
    return formatMoney(cents, currency);
}

/** Stacked bar of MRR per paid plan, drawn with SVG attributes (the CSP forbids inline styles). */
function MrrBreakdown({ overview }: { overview: BillingOverview }) {
    const paid = overview.plans.filter(p => p.mrrCents > 0 && p.currency === overview.currency);
    const total = paid.reduce((s, p) => s + p.mrrCents, 0);
    // Each plan's segment: its left edge and width on a 0–1000 axis, with a small gap between segments.
    const segments = paid.map((p, i) => {
        const before = paid.slice(0, i).reduce((s, q) => s + q.mrrCents, 0);
        const width = total ? (p.mrrCents / total) * 1000 : 0;
        return { plan: p, x: total ? (before / total) * 1000 : 0, width: Math.max(0, width - (i < paid.length - 1 ? 3 : 0)) };
    });
    return (
        <Card
            title="MRR by plan"
            actions={<span className="qdb-tag">Total: {money(total, overview.currency)} / mo</span>}
        >
            {total === 0 ? (
                <p className="qdb-hint">No paid subscriptions yet. Revenue appears here once members pay for a plan.</p>
            ) : (
                <>
                    <svg
                        className="qdb-stackbar"
                        viewBox="0 0 1000 10"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label={paid.map(p => `${p.name} ${money(p.mrrCents, p.currency)}`).join(", ")}
                    >
                        {segments.map((seg, i) => (
                            <rect
                                key={seg.plan.planId}
                                x={seg.x}
                                y={0}
                                width={seg.width}
                                height={10}
                                className={`qdb-fill-${(i % 6) + 1}`}
                            />
                        ))}
                    </svg>
                    <div className="qdb-legend">
                        {paid.map((p, i) => (
                            <Link key={p.planId} href={withQuery(ADMIN_HOME, { plan: p.code })} className="qdb-legend-item" scroll={false}>
                                <span className={`qdb-dot qdb-fill-${(i % 6) + 1}`} aria-hidden="true" />
                                <span>{p.name}</span>
                                <span className="qdb-mono">{money(p.mrrCents, p.currency)}</span>
                            </Link>
                        ))}
                    </div>
                </>
            )}
            {overview.otherCurrencies.length > 0 && (
                <p className="qdb-hint">
                    Also billed in other currencies:{" "}
                    {overview.otherCurrencies.map(c => `${money(c.cents, c.currency)} / mo`).join(", ")}.
                </p>
            )}
        </Card>
    );
}

function renewalText(s: SubscriberListItem): string {
    if (!s.plan) return "—";
    if (s.status === "trialing" && s.trialEnd) return `Trial ends ${formatDate(s.trialEnd)}`;
    if (s.plan.priceCents === 0) return "Free";
    if (!s.renewsAt) return "—";
    return s.cancelAtPeriodEnd ? `Ends ${formatDate(s.renewsAt)}` : formatDate(s.renewsAt);
}

async function ManagePanel({
    userId,
    session,
    plans,
}: {
    userId: string;
    session: WebSessionContext;
    plans: Awaited<ReturnType<typeof listActivePlans>>;
}) {
    const detail = await getAdminUserDetail(userId);
    if (!detail) return <p className="qdb-hint">That account no longer exists.</p>;
    const { user, devices, subscriptions, availableRoles } = detail;
    const can = (permission: string) => hasAdminAccess(session.user, permission);
    const self = user.id === session.user.id;
    const back = adminUserPath(user.id);
    const base = `/api/quickdb/admin/users/${encodeURIComponent(user.id)}`;
    const current = subscriptions[0];
    const activeDevices = devices.filter(d => toBool(d.is_active));

    return (
        <div className="qdb-manage">
            <div className="qdb-manage-block">
                <span className="qdb-eyebrow">Role</span>
                {can("admin.users.manage") && !self ? (
                    <form method="post" action={`${base}/role`}>
                        <CsrfInput token={session.csrfToken} />
                        <select
                            name="role_code"
                            defaultValue={user.roles.find(r => r in ROLE_LABELS && r !== "user") ?? "user"}
                            className="qdb-select qdb-input-sm"
                            aria-label="Role"
                        >
                            {availableRoles.map(r => (
                                <option key={r.code} value={r.code}>
                                    {ROLE_LABELS[r.code] ?? r.name}
                                </option>
                            ))}
                        </select>
                        <SubmitButton variant="secondary" size="sm" pendingLabel="Saving">
                            Set role
                        </SubmitButton>
                    </form>
                ) : (
                    <span className="qdb-small">
                        {user.roles.map(r => ROLE_LABELS[r] ?? humanize(r)).join(", ") || "Member"}
                        {self && <span className="qdb-hint"> (your own account)</span>}
                    </span>
                )}
            </div>

            <div className="qdb-manage-block">
                <span className="qdb-eyebrow">Grant a plan</span>
                {can("admin.subscriptions.manage") ? (
                    <form method="post" action={`${base}/change-plan`}>
                        <CsrfInput token={session.csrfToken} />
                        <select
                            name="plan_code"
                            defaultValue={current?.plan_code}
                            className="qdb-select qdb-input-sm"
                            aria-label="Plan"
                        >
                            {plans.map(p => (
                                <option key={p.code} value={p.code}>
                                    {p.name}
                                </option>
                            ))}
                        </select>
                        <select name="duration" defaultValue="never" className="qdb-select qdb-input-sm" aria-label="For">
                            <option value="30">30 days</option>
                            <option value="90">90 days</option>
                            <option value="365">1 year</option>
                            <option value="never">No end date</option>
                        </select>
                        <SubmitButton variant="secondary" size="sm" pendingLabel="Granting">
                            Grant
                        </SubmitButton>
                    </form>
                ) : (
                    <span className="qdb-small">{current ? current.plan_name : "No plan"}</span>
                )}
                <span className="qdb-hint">Free of charge; replaces their current subscription.</span>
            </div>

            <div className="qdb-manage-block">
                <span className="qdb-eyebrow">Account</span>
                <div className="qdb-btn-row">
                    {can("admin.users.manage") && !self && (
                        <form method="post" action={`${base}/${user.isActive ? "suspend" : "activate"}`} className="qdb-inline-form">
                            <CsrfInput token={session.csrfToken} />
                            {user.isActive ? (
                                <SubmitButton variant="danger" size="sm" confirmLabel="Click again to suspend" pendingLabel="Suspending">
                                    Suspend
                                </SubmitButton>
                            ) : (
                                <SubmitButton variant="secondary" size="sm" pendingLabel="Reactivating">
                                    Reactivate
                                </SubmitButton>
                            )}
                        </form>
                    )}
                    {can("admin.devices.manage") && (
                        <form method="post" action={`${base}/revoke-all`} className="qdb-inline-form">
                            <CsrfInput token={session.csrfToken} />
                            <SubmitButton variant="secondary" size="sm" confirmLabel="Sign out everywhere?" pendingLabel="Signing out">
                                Sign out everywhere
                            </SubmitButton>
                        </form>
                    )}
                </div>
                <span className="qdb-hint">
                    {user.mfaEnabled ? "Two-factor on." : "Two-factor off."} Joined {formatDate(user.createdAt)}.
                </span>
            </div>

            <div className="qdb-manage-block qdb-manage-wide">
                <span className="qdb-eyebrow">
                    Devices ({activeDevices.length} active{devices.length > activeDevices.length ? `, ${devices.length - activeDevices.length} revoked` : ""})
                </span>
                {activeDevices.length === 0 ? (
                    <span className="qdb-hint">No signed-in VS Code or desktop installs.</span>
                ) : (
                    <ul className="qdb-list">
                        {activeDevices.map(d => (
                            <li key={d.id}>
                                <Icon name="device" className="qdb-list-icon" />
                                <span className="qdb-list-main">
                                    <span className="qdb-list-title">{d.device_name}</span>
                                    <span className="qdb-list-sub">
                                        {d.platform} · v{d.extension_version} · last seen {formatRelative(d.last_seen_at)}
                                    </span>
                                </span>
                                {can("admin.devices.manage") && (
                                    <form
                                        method="post"
                                        action={`/api/quickdb/admin/devices/${encodeURIComponent(d.id)}/revoke`}
                                        className="qdb-inline-form"
                                    >
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="return_to" value={back} />
                                        <SubmitButton variant="ghost" size="sm" pendingLabel="Revoking">
                                            Revoke
                                        </SubmitButton>
                                    </form>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {subscriptions.length > 0 && (
                <div className="qdb-manage-block qdb-manage-wide">
                    <span className="qdb-eyebrow">Subscription history</span>
                    <ul className="qdb-list">
                        {subscriptions.slice(0, 5).map(s => (
                            <li key={s.id}>
                                <span className="qdb-list-main">
                                    <span className="qdb-list-title">{s.plan_name}</span>
                                    <span className="qdb-list-sub">
                                        {s.current_period_end
                                            ? `${toBool(s.cancel_at_period_end) ? "Ends" : "Period ends"} ${formatDate(s.current_period_end)}`
                                            : "No end date"}
                                    </span>
                                </span>
                                <StatusBadge status={s.status} />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/quickdb/admin/users">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.users.read");
    const q = (firstParam(params.q) ?? "").slice(0, 100);
    const status = parseSubscriberStatus(firstParam(params.status));
    const planCode = (firstParam(params.plan) ?? "").slice(0, 32) || undefined;
    const page = Number(firstParam(params.page)) || 1;
    const manageId = firstParam(params.manage) ?? null;
    const openInvite = firstParam(params.panel) === "invite";

    const [overview, list, plans, policy] = await Promise.all([
        getBillingOverview(),
        listSubscribersPage({ search: q, status, planCode, page }),
        listActivePlans(),
        getPortalPolicy(),
    ]);

    const filters = { q, status, plan: planCode };
    const plan = planCode ? plans.find(p => p.code === planCode) : undefined;
    const manageInList = manageId ? list.items.some(u => u.id === manageId) : false;
    const paidMix = overview.plans
        .filter(p => p.priceCents > 0 && p.active > 0)
        .slice(0, 3)
        .map(p => `${formatNumber(p.active)} ${p.name}`)
        .join(" · ");
    const trialPlan = plans.find(p => p.code === policy.trial.planCode);
    const canInvite = hasAdminAccess(session.user, "admin.users.manage");
    const manageRow = manageId && (
        <ManagePanel userId={manageId} session={session} plans={plans} />
    );

    return (
        <>
            <PageHeader
                title="Users & billing"
                badges={<Tag>{plural(overview.paidUsers, "paid seat")}</Tag>}
                description="QuickDB members, recurring revenue and plan assignments across workspaces."
                actions={
                    <a href={withQuery("/api/quickdb/admin/users/export", filters)} className="qdb-btn qdb-btn-primary" download>
                        <Icon name="download" />
                        Export billing CSV
                    </a>
                }
            />

            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <section className="qdb-kpis" aria-label="Billing summary">
                <Kpi
                    label="Monthly recurring revenue"
                    value={money(overview.mrrCents, overview.currency)}
                    side={
                        overview.newMrrCents > 0 ? (
                            <Badge tone="green">+{money(overview.newMrrCents, overview.currency)}</Badge>
                        ) : undefined
                    }
                    note={
                        overview.newMrrCents > 0
                            ? "New paid subscriptions in the last 30 days"
                            : `${money(overview.mrrCents * 12, overview.currency)} a year at this rate`
                    }
                />
                <Kpi
                    label="Active paid users"
                    value={formatNumber(overview.paidUsers)}
                    side={`${formatNumber(overview.totalUsers)} total`}
                    note={paidMix || "Nobody is on a paid plan yet"}
                />
                <Kpi
                    label="Trial conversion"
                    value={percent(overview.trial.rate)}
                    side={plural(overview.trial.running, "trial")}
                    sideAccent
                    note={
                        policy.trial.enabled
                            ? `${policy.trial.days}-day ${trialPlan?.name ?? policy.trial.planCode} trial`
                            : overview.trial.started > 0
                              ? `${formatNumber(overview.trial.converted)} of ${formatNumber(overview.trial.started)} trials converted`
                              : "Trials are turned off"
                    }
                />
                <Kpi
                    label="Past due"
                    value={formatNumber(overview.pastDue.count)}
                    side={
                        overview.pastDue.atRiskCents > 0 ? (
                            <Badge tone="amber">{money(overview.pastDue.atRiskCents, overview.currency)} risk</Badge>
                        ) : undefined
                    }
                    note={overview.pastDue.count > 0 ? "Waiting on a failed card payment" : "No failed payments"}
                />
            </section>

            <MrrBreakdown overview={overview} />

            <section className="qdb-stack" aria-label="Members">
                <div className="qdb-toolbar">
                    <SearchForm
                        action={ADMIN_HOME}
                        defaultValue={q}
                        placeholder="Search name, email or workspace…"
                        hidden={{ status, plan: planCode }}
                    />
                    <FilterChips
                        label="Filter by status"
                        items={STATUS_CHIPS.map(c => ({
                            href: withQuery(ADMIN_HOME, { q, plan: planCode, status: c.id }),
                            label: c.id === "" ? `All (${formatNumber(status ? 0 : list.total) || "…"})`.replace(" (…)", "") : c.label,
                            active: (status ?? "") === c.id,
                        }))}
                    />
                </div>

                {(plan || planCode) && (
                    <div className="qdb-btn-row">
                        <span className="qdb-hint">Showing members on</span>
                        <Link href={withQuery(ADMIN_HOME, { q, status })} className="qdb-chip" aria-current="true" scroll={false}>
                            {plan?.name ?? planCode} <Icon name="close" />
                        </Link>
                    </div>
                )}

                {manageId && !manageInList && (
                    <Card
                        title="Manage member"
                        actions={
                            <Link href={withQuery(ADMIN_HOME, { ...filters, page })} className="qdb-btn qdb-btn-secondary qdb-btn-sm" scroll={false}>
                                Close
                            </Link>
                        }
                        flush
                    >
                        {manageRow}
                    </Card>
                )}

                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th scope="col">Subscriber / workspace</th>
                                <th scope="col">Plan</th>
                                <th scope="col">Status</th>
                                <th scope="col">Devices</th>
                                <th scope="col">MRR</th>
                                <th scope="col">Renewal</th>
                                <th scope="col" className="qdb-right">
                                    Action
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.items.length === 0 && (
                                <EmptyRow colSpan={7} title="No members match">
                                    {q || status || planCode ? "Try another search or filter." : "Nobody has signed up yet."}
                                </EmptyRow>
                            )}
                            {list.items.map(u => {
                                const open = u.id === manageId;
                                return [
                                    <tr key={u.id} data-open={open || undefined}>
                                        <td>
                                            <div className="qdb-who">
                                                <ProfileAvatar name={u.name || u.email} avatarUrl={u.avatarUrl} size="small" />
                                                <div>
                                                    <span className="qdb-cell-main">
                                                        {u.name || u.email.split("@")[0]}
                                                        {u.organization && ` · ${u.organization}`}
                                                        {u.isStaff && (
                                                            <>
                                                                {" "}
                                                                <Badge tone="teal">{ROLE_LABELS[u.roles.find(r => r in ROLE_LABELS && r !== "user") ?? ""] ?? "Staff"}</Badge>
                                                            </>
                                                        )}
                                                    </span>
                                                    <span className="qdb-cell-sub">{u.email}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{u.plan?.name ?? <span className="qdb-muted">No plan</span>}</td>
                                        <td>
                                            {u.status === "none" ? (
                                                <Badge tone="slate">No plan</Badge>
                                            ) : (
                                                <StatusBadge status={u.status} />
                                            )}
                                        </td>
                                        <td className="qdb-mono">
                                            {u.devicesActive} / {u.plan ? u.plan.deviceLimit : "—"}
                                        </td>
                                        <td className="qdb-mono">{u.plan ? money(u.mrrCents, u.plan.currency) : "—"}</td>
                                        <td>{renewalText(u)}</td>
                                        <td className="qdb-right">
                                            <Link
                                                href={open ? withQuery(ADMIN_HOME, { ...filters, page }) : withQuery(ADMIN_HOME, { ...filters, page, manage: u.id })}
                                                className="qdb-text-btn"
                                                aria-expanded={open}
                                                scroll={false}
                                            >
                                                {open ? "Close" : "Manage"}
                                            </Link>
                                        </td>
                                    </tr>,
                                    open && (
                                        <tr key={`${u.id}-manage`} data-open="true">
                                            <td colSpan={7}>{manageRow}</td>
                                        </tr>
                                    ),
                                ];
                            })}
                        </tbody>
                    </table>
                    {list.pageCount > 1 && (
                        <nav className="qdb-pager" aria-label="Pages">
                            <span>
                                Page {list.page} of {list.pageCount} · {formatNumber(list.total)} members
                            </span>
                            <span className="qdb-btn-row">
                                {list.page > 1 && (
                                    <Link href={withQuery(ADMIN_HOME, { ...filters, page: list.page - 1 })} className="qdb-btn qdb-btn-secondary qdb-btn-sm">
                                        Previous
                                    </Link>
                                )}
                                {list.page < list.pageCount && (
                                    <Link href={withQuery(ADMIN_HOME, { ...filters, page: list.page + 1 })} className="qdb-btn qdb-btn-secondary qdb-btn-sm">
                                        Next
                                    </Link>
                                )}
                            </span>
                        </nav>
                    )}
                </div>
            </section>

            {canInvite && (
                <details className="qdb-acc" id="invite" open={openInvite}>
                    <summary>
                        <div className="qdb-acc-lead">
                            <span className="qdb-acc-icon">
                                <Icon name="mail" />
                            </span>
                            <span className="qdb-acc-text">
                                <span className="qdb-h3">Invite a member</span>
                                <span className="qdb-acc-desc">
                                    Creates the account now, so they can sign in even while sign-ups are closed.
                                </span>
                            </span>
                        </div>
                        <span className="qdb-acc-side">
                            <Icon name="chevron" className="qdb-acc-chevron" />
                        </span>
                    </summary>
                    <form method="post" action="/api/quickdb/admin/users" className="qdb-acc-body qdb-acc-pad qdb-form">
                        <CsrfInput token={session.csrfToken} />
                        <div className="qdb-form-grid qdb-form-grid-3">
                            <Field label="Email" htmlFor="invite_email">
                                <input id="invite_email" name="email" type="email" required maxLength={255} className="qdb-input" />
                            </Field>
                            <Field label="Name" htmlFor="invite_name" hint="Optional.">
                                <input id="invite_name" name="name" maxLength={100} className="qdb-input" />
                            </Field>
                            <Field label="Plan" htmlFor="invite_plan" hint="Optional; granted free.">
                                <select id="invite_plan" name="plan_code" defaultValue="" className="qdb-select">
                                    <option value="">Default for sign-ups</option>
                                    {plans.map(p => (
                                        <option key={p.code} value={p.code}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        <div>
                            <SubmitButton pendingLabel="Inviting">Create account</SubmitButton>
                        </div>
                    </form>
                </details>
            )}
        </>
    );
}
