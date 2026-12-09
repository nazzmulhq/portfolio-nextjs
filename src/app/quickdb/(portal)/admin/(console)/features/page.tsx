import type { Metadata } from "next";
import Link from "next/link";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { gateSummary } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import { CsrfInput, Field, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import {
    CUSTOM_FEATURE_PREFIX,
    EXTENSION_TOOLS,
    PERMISSION_GROUPS,
    PLAN_PERMISSIONS,
    TOOL_CATEGORIES,
    toolName,
} from "@src/lib/qdb/catalog";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { getPlatformPolicy } from "@src/lib/qdb/services/platformPolicyService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feature matrix" };

interface MatrixItem {
    key: string;
    name: string;
    description: string;
    note?: string;
}

/** One block of matrix rows (a tool category, a permission group, custom features). */
function MatrixGroup({
    title,
    hint,
    items,
    plans,
    cells,
    csrfToken,
}: {
    title: string;
    hint: string;
    items: MatrixItem[];
    plans: PlanWithFeatures[];
    cells: Map<string, Map<string, PlanWithFeatures["features"][number]>>;
    csrfToken: string;
}) {
    return (
        <tbody>
            <tr className="qdb-table-group">
                <th scope="colgroup" colSpan={plans.length + 1}>
                    {title} <span className="qdb-hint">{hint}</span>
                </th>
            </tr>
            {items.map(item => (
                <tr key={item.key} id={`feature-${item.key}`}>
                    <th scope="row">
                        <div className="qdb-cell-main">{item.name}</div>
                        {item.description && <div className="qdb-cell-sub">{item.description}</div>}
                        {item.note && <div className="qdb-cell-sub">{item.note}</div>}
                    </th>
                    {plans.map(p => {
                        const feature = cells.get(p.id)?.get(item.key);
                        const on = Boolean(feature?.enabled);
                        const gate = on ? gateSummary(feature) : "";
                        return (
                            <td key={p.id}>
                                <form method="post" action="/api/quickdb/admin/features" className="qdb-cell-toggle">
                                    <CsrfInput token={csrfToken} />
                                    <input type="hidden" name="plan_id" value={p.id} />
                                    <input type="hidden" name="feature_key" value={item.key} />
                                    {!on && <input type="hidden" name="enabled" value="on" />}
                                    <button
                                        type="submit"
                                        className="qdb-tick"
                                        data-on={on}
                                        aria-label={`${item.name} on ${p.name}: ${on ? "included, select to remove" : "not included, select to add"}`}
                                    >
                                        {on ? "On" : "Off"}
                                    </button>
                                    {gate && <span className="qdb-hint">{gate}</span>}
                                </form>
                            </td>
                        );
                    })}
                </tr>
            ))}
        </tbody>
    );
}

export default async function AdminFeaturesPage({ searchParams }: PageProps<"/quickdb/admin/features">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.features.manage");
    const [plans, policy, custom] = await Promise.all([listActivePlans(), getPlatformPolicy(), listCustomFeatures()]);
    const cells = new Map(plans.map(p => [p.id, new Map(p.features.map(f => [f.featureKey, f]))]));
    const countOn = (planId: string, keys: readonly { key: string }[]) =>
        keys.filter(t => cells.get(planId)?.get(t.key)?.enabled).length;

    return (
        <>
            <PageHeader
                title="Feature matrix"
                description={
                    <>
                        Every QuickDB tool, every action inside the tools, and your own features, for every active plan.
                        Select a cell to switch it on or off for the plan; members on that plan get the change the next
                        time the extension checks in, within two minutes. Dates and minimum versions are set on each{" "}
                        <Link href="/quickdb/admin/plans" className="qdb-link">
                            plan
                        </Link>
                        .
                    </>
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            {policy.planMode === "login_only" && (
                <div className="qdb-alert qdb-alert-info" role="note">
                    <Icon name="alert" />
                    <span>
                        Access is set to <strong>Login only</strong>: every signed-in member gets every tool and action,
                        and this matrix takes effect once you switch to a plan mode on{" "}
                        <Link href="/quickdb/admin/access" className="qdb-link">
                            Access &amp; sign-in
                        </Link>
                        .
                    </span>
                </div>
            )}

            <Panel flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table qdb-matrix">
                        <thead>
                            <tr>
                                <th scope="col">Feature</th>
                                {plans.map(p => (
                                    <th key={p.id} scope="col">
                                        <Link href={`/quickdb/admin/plans/${p.id}`} className="qdb-link">
                                            {p.name}
                                        </Link>
                                        <div className="qdb-cell-sub">
                                            {countOn(p.id, EXTENSION_TOOLS)} of {EXTENSION_TOOLS.length} tools
                                        </div>
                                        <div className="qdb-cell-sub">
                                            {countOn(p.id, PLAN_PERMISSIONS)} of {PLAN_PERMISSIONS.length} actions
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        {TOOL_CATEGORIES.map(category => {
                            const tools = EXTENSION_TOOLS.filter(t => t.category === category);
                            return (
                                <MatrixGroup
                                    key={category}
                                    title={category}
                                    hint={`${tools.length} tools`}
                                    items={tools}
                                    plans={plans}
                                    cells={cells}
                                    csrfToken={session.csrfToken}
                                />
                            );
                        })}
                        {PERMISSION_GROUPS.map(group => {
                            const perms = PLAN_PERMISSIONS.filter(p => p.group === group);
                            return (
                                <MatrixGroup
                                    key={group}
                                    title={`${group} actions`}
                                    hint="inside the tools; a locked action shows a lock in the extension"
                                    items={perms.map(p => ({
                                        ...p,
                                        note: `Used in ${p.tools.map(toolName).join(", ")}`,
                                    }))}
                                    plans={plans}
                                    cells={cells}
                                    csrfToken={session.csrfToken}
                                />
                            );
                        })}
                        {custom.length > 0 && (
                            <MatrixGroup
                                title="Custom features"
                                hint={`${custom.length} added by admins`}
                                items={custom}
                                plans={plans}
                                cells={cells}
                                csrfToken={session.csrfToken}
                            />
                        )}
                    </table>
                </div>
            </Panel>

            <div id="custom" className="qdb-cols">
                <Panel
                    title="Add a feature"
                    description="For a perk shown on plan cards (priority support, onboarding call…), or an ID a coming extension release will read. It starts off on every plan."
                >
                    <form method="post" action="/api/quickdb/admin/features/custom" className="qdb-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="action" value="create" />
                        <Field label="Name" htmlFor="cf_name">
                            <input id="cf_name" name="name" required minLength={2} maxLength={80} className="qdb-input" placeholder="Priority support" />
                        </Field>
                        <Field
                            label="Feature ID"
                            htmlFor="cf_key"
                            hint={`Lowercase letters, digits and _. Stored as ${CUSTOM_FEATURE_PREFIX}<id>, and can't change later.`}
                        >
                            <input
                                id="cf_key"
                                name="key"
                                required
                                pattern="[a-z][a-z0-9_]{1,40}"
                                maxLength={41}
                                className="qdb-input qdb-data"
                                placeholder="priority_support"
                            />
                        </Field>
                        <Field label="Description" htmlFor="cf_description" hint="Optional. Up to 300 characters.">
                            <textarea id="cf_description" name="description" rows={2} maxLength={300} className="qdb-textarea" />
                        </Field>
                        <div>
                            <SubmitButton pendingLabel="Adding">Add feature</SubmitButton>
                        </div>
                    </form>
                </Panel>

                <Panel
                    title={`Custom features (${custom.length})`}
                    description="Rename or delete. Deleting takes the feature off every plan and every member."
                >
                    {custom.length === 0 ? (
                        <p className="qdb-hint">None yet.</p>
                    ) : (
                        <div className="qdb-stack">
                            {custom.map(f => (
                                <details key={f.id} className="qdb-gate">
                                    <summary>
                                        <span>{f.name}</span>
                                        <span className="qdb-hint qdb-data">{f.key}</span>
                                    </summary>
                                    <form method="post" action="/api/quickdb/admin/features/custom" className="qdb-form">
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="action" value="update" />
                                        <input type="hidden" name="id" value={f.id} />
                                        <Field label="Name" htmlFor={`cf_name_${f.id}`}>
                                            <input
                                                id={`cf_name_${f.id}`}
                                                name="name"
                                                required
                                                minLength={2}
                                                maxLength={80}
                                                defaultValue={f.name}
                                                className="qdb-input"
                                            />
                                        </Field>
                                        <Field label="Description" htmlFor={`cf_desc_${f.id}`}>
                                            <textarea
                                                id={`cf_desc_${f.id}`}
                                                name="description"
                                                rows={2}
                                                maxLength={300}
                                                defaultValue={f.description}
                                                className="qdb-textarea"
                                            />
                                        </Field>
                                        <div>
                                            <SubmitButton variant="secondary" pendingLabel="Saving">
                                                Save
                                            </SubmitButton>
                                        </div>
                                    </form>
                                    <form method="post" action="/api/quickdb/admin/features/custom">
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="action" value="delete" />
                                        <input type="hidden" name="id" value={f.id} />
                                        <SubmitButton variant="danger" confirmLabel="Click again to delete" pendingLabel="Deleting">
                                            Delete feature
                                        </SubmitButton>
                                    </form>
                                </details>
                            ))}
                        </div>
                    )}
                </Panel>
            </div>
        </>
    );
}
