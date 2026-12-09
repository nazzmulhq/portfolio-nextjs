import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatNumber } from "@src/components/quickdb-portal/format";
import {
    Badge,
    CsrfInput,
    EmptyRow,
    Field,
    FilterChips,
    PageHeader,
    Panel,
    StatusBadge,
    withQuery,
} from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAdminUsersPage } from "@src/lib/qdb/services/adminService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { getPlatformPolicy } from "@src/lib/qdb/services/platformPolicyService";
import { hasAdminAccess, toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Users & roles" };

const BASE = "/quickdb/admin/users";
const STATUS_FILTERS = [
    { value: "", label: "Everyone" },
    { value: "active", label: "Active" },
    { value: "pending", label: "Onboarding" },
    { value: "suspended", label: "Suspended" },
    { value: "admins", label: "Staff" },
];

export default async function AdminUsersPage({ searchParams }: PageProps<"/quickdb/admin/users">) {
    const params = await searchParams;
    const q = firstParam(params.q) || "";
    const sort = firstParam(params.sort) || "created_at";
    const status = firstParam(params.status) || "";
    const plan = firstParam(params.plan) || "";
    const page = Number(firstParam(params.page) || "1") || 1;

    const session = await requireAdminPortalSession("admin.users.read");
    const canManage = hasAdminAccess(session.user, "admin.users.manage");
    const [result, plans, policy] = await Promise.all([
        listAdminUsersPage({ search: q, sort, status, planCode: plan, page }),
        listActivePlans(),
        getPlatformPolicy(),
    ]);
    const defaultPlan = plans.find(p => p.code === policy.defaultPlanCode);
    // An empty choice leaves the plan to onboarding, which follows the access policy.
    const signUpChoice =
        policy.planMode === "plan_required"
            ? "They choose on the plan step"
            : `Default plan (${defaultPlan?.name ?? policy.defaultPlanCode})`;
    const keep = { q, sort, plan };

    return (
        <>
            <PageHeader
                title="Users & roles"
                eyebrow="Admin console"
                description={`${formatNumber(result.total)} ${result.total === 1 ? "account matches" : "accounts match"} these filters.`}
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <div className={canManage ? "qdb-cols-side" : "qdb-stack"}>
                <Panel flush>
                    <Form action={BASE} className="qdb-toolbar">
                        {status && <input type="hidden" name="status" value={status} />}
                        <div className="qdb-field qdb-grow">
                            <label htmlFor="q" className="qdb-label">
                                Search
                            </label>
                            <input
                                id="q"
                                name="q"
                                type="search"
                                defaultValue={q}
                                placeholder="Name or email"
                                className="qdb-input"
                            />
                        </div>
                        <div className="qdb-field">
                            <label htmlFor="plan" className="qdb-label">
                                Plan
                            </label>
                            <select id="plan" name="plan" defaultValue={plan} className="qdb-select">
                                <option value="">Any plan</option>
                                {plans.map(p => (
                                    <option key={p.code} value={p.code}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="qdb-field">
                            <label htmlFor="sort" className="qdb-label">
                                Sort
                            </label>
                            <select id="sort" name="sort" defaultValue={sort} className="qdb-select">
                                <option value="created_at">Newest</option>
                                <option value="updated_at">Recently updated</option>
                                <option value="email">Email, A to Z</option>
                                <option value="name">Name, A to Z</option>
                            </select>
                        </div>
                        <button type="submit" className="qdb-btn qdb-btn-secondary">
                            Apply
                        </button>
                    </Form>
                    <div className="qdb-toolbar">
                        <FilterChips
                            items={STATUS_FILTERS.map(f => ({
                                href: withQuery(BASE, { ...keep, status: f.value }),
                                label: f.label,
                                active: status === f.value,
                            }))}
                        />
                    </div>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Plan</th>
                                    <th>Status</th>
                                    <th>Joined</th>
                                </tr>
                            </thead>
                            <tbody>
                                {result.rows.map(u => (
                                    <tr key={u.id}>
                                        <td>
                                            <div className="qdb-cell-main">
                                                <Link href={`${BASE}/${u.id}`} className="qdb-link">
                                                    {u.name || u.email}
                                                </Link>{" "}
                                                {u.roles
                                                    .filter(r => r !== "user")
                                                    .map(r => (
                                                        <Badge key={r} tone="sky" plain>
                                                            {r.replace("_", " ")}
                                                        </Badge>
                                                    ))}
                                            </div>
                                            <div className="qdb-cell-sub">{u.email}</div>
                                        </td>
                                        <td>
                                            {u.plan_name ? (
                                                <>
                                                    <div>{u.plan_name}</div>
                                                    <div className="qdb-cell-sub">{u.sub_status}</div>
                                                </>
                                            ) : (
                                                <span className="qdb-muted">None</span>
                                            )}
                                        </td>
                                        <td>
                                            {!toBool(u.is_active) ? (
                                                <StatusBadge status="suspended" />
                                            ) : !toBool(u.onboarding_completed) ? (
                                                <StatusBadge status="pending" label="Onboarding" />
                                            ) : (
                                                <StatusBadge status="active" />
                                            )}
                                        </td>
                                        <td className="qdb-muted">{formatDate(u.created_at)}</td>
                                    </tr>
                                ))}
                                {result.rows.length === 0 && (
                                    <EmptyRow colSpan={4} title="No users match">
                                        Clear the search or pick another filter.
                                    </EmptyRow>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {result.pageCount > 1 && (
                        <nav className="qdb-pager" aria-label="Pagination">
                            <span>
                                Page {result.page} of {result.pageCount}
                            </span>
                            <span className="qdb-btn-row">
                                {result.page > 1 && (
                                    <Link
                                        href={withQuery(BASE, { ...keep, status, page: result.page - 1 })}
                                        className="qdb-btn qdb-btn-secondary qdb-btn-sm"
                                    >
                                        Previous
                                    </Link>
                                )}
                                {result.page < result.pageCount && (
                                    <Link
                                        href={withQuery(BASE, { ...keep, status, page: result.page + 1 })}
                                        className="qdb-btn qdb-btn-secondary qdb-btn-sm"
                                    >
                                        Next
                                    </Link>
                                )}
                            </span>
                        </nav>
                    )}
                </Panel>

                {canManage && (
                    <form method="post" action="/api/quickdb/admin/users">
                        <CsrfInput token={session.csrfToken} />
                        <Panel
                            title="Invite someone"
                            description="Creates the account now, so they can sign in with this email even when sign-ups are closed."
                            footer={<SubmitButton pendingLabel="Creating">Create account</SubmitButton>}
                        >
                            <div className="qdb-form">
                                <Field label="Email" htmlFor="invite-email">
                                    <input id="invite-email" name="email" type="email" required className="qdb-input" />
                                </Field>
                                <Field label="Name" htmlFor="invite-name" hint="Optional">
                                    <input id="invite-name" name="name" className="qdb-input" />
                                </Field>
                                <Field label="Start on plan" htmlFor="invite-plan" hint="Optional. Granted without payment.">
                                    <select id="invite-plan" name="plan_code" defaultValue="" className="qdb-select">
                                        <option value="">{signUpChoice}</option>
                                        {plans.map(p => (
                                            <option key={p.code} value={p.code}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            </div>
                        </Panel>
                    </form>
                )}
            </div>
        </>
    );
}
