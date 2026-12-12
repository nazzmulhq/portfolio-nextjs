import type { Metadata } from "next";
import Link from "next/link";
import AccessSettings from "@src/components/quickdb-portal/AccessSettings";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import CustomFeatures from "@src/components/quickdb-portal/CustomFeatures";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatNumber } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import PlanEditor, { PLAN_FORM_ID, planItems } from "@src/components/quickdb-portal/PlanEditor";
import { Badge, Card, CsrfInput, PageHeader, Tag } from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_PLANS, adminPlanPath } from "@src/lib/qdb/portalPaths";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import { listPlansForAdmin, planDeleteBlocker, type AdminPlanRow } from "@src/lib/qdb/services/planCatalogService";
import { billingProvider, planOnSale } from "@src/lib/qdb/services/stripeService";
import { getPaddleSetupStatus } from "@src/lib/qdb/services/paddleSetupService";
import { currentRequiredExtensionVersion } from "@src/lib/qdb/services/accessPolicyService";
import { getPublishedVersions } from "@src/lib/qdb/services/extensionReleaseService";
import PaddleSetup from "@src/components/quickdb-portal/PaddleSetup";
import { hasAdminAccess } from "@src/lib/qdb/services/types";

const PADDLE_SETUP = `${ADMIN_PLANS}?panel=payments#payments`;

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Plans & permissions" };

function PlanStatus({ plan, csrfToken, deleteBlocker }: { plan: AdminPlanRow; csrfToken: string; deleteBlocker: string | null }) {
    const action = `/api/quickdb/admin/plans/${encodeURIComponent(plan.id)}`;
    return (
        <Card
            title="Plan status"
            description={
                plan.isActive
                    ? `${formatNumber(plan.activeSubscribers)} ${plan.activeSubscribers === 1 ? "member is" : "members are"} on this plan. Archiving hides it from new sign-ups; current members keep it until they change plans.`
                    : "Archived: hidden from members and sign-ups. Restore it to offer it again."
            }
        >
            <div className="qdb-btn-row">
                {plan.isActive && !plan.isDefault && (
                    <form method="post" action={action} className="qdb-inline-form">
                        <CsrfInput token={csrfToken} />
                        <input type="hidden" name="action" value="make_default" />
                        <SubmitButton variant="secondary" pendingLabel="Saving">
                            Make default for sign-ups
                        </SubmitButton>
                    </form>
                )}
                {!plan.isDefault && (
                    <form method="post" action={action} className="qdb-inline-form">
                        <CsrfInput token={csrfToken} />
                        <input type="hidden" name="action" value={plan.isActive ? "archive" : "restore"} />
                        {plan.isActive ? (
                            <SubmitButton variant="secondary" confirmLabel="Click again to archive" pendingLabel="Archiving">
                                Archive plan
                            </SubmitButton>
                        ) : (
                            <SubmitButton variant="secondary" pendingLabel="Restoring">
                                Restore plan
                            </SubmitButton>
                        )}
                    </form>
                )}
                {deleteBlocker ? (
                    <span className="qdb-hint">{deleteBlocker}</span>
                ) : (
                    <form method="post" action={action} className="qdb-inline-form">
                        <CsrfInput token={csrfToken} />
                        <input type="hidden" name="action" value="delete" />
                        <SubmitButton variant="danger" confirmLabel="Click again to delete for good" pendingLabel="Deleting">
                            Delete plan
                        </SubmitButton>
                    </form>
                )}
            </div>
            {plan.isDefault && (
                <p className="qdb-hint">
                    This is the default plan for new sign-ups, so it can&apos;t be archived. Make another plan the default
                    first.
                </p>
            )}
        </Card>
    );
}

export default async function AdminPlansPage({ searchParams }: PageProps<"/quickdb/admin/plans">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.subscriptions.manage");
    const [plans, policy, customFeatures, activePlans] = await Promise.all([
        listPlansForAdmin(),
        getPortalPolicy(),
        listCustomFeatures(),
        listActivePlans(),
    ]);

    const requested = firstParam(params.plan);
    const isNew = requested === "new";
    const selected = isNew
        ? undefined
        : (plans.find(p => p.id === requested) ?? plans.find(p => p.isDefault && p.isActive) ?? plans.find(p => p.isActive) ?? plans[0]);
    const panel = firstParam(params.panel);
    const canAccess = hasAdminAccess(session.user, "admin.settings.manage");
    const canCustom = hasAdminAccess(session.user, "admin.features.manage");

    const items = planItems(customFeatures);
    const total = items.all.length;
    const enabledCount = (plan: AdminPlanRow) => {
        const on = new Set(plan.features.filter(f => f.enabled).map(f => f.featureKey));
        return items.all.filter(i => on.has(i.key)).length;
    };
    const newDefaults = items.all.filter(i => i.defaultOn).length;
    const deleteBlocker = selected ? await planDeleteBlocker(selected.id, selected.code) : null;
    const ordered = [...plans.filter(p => p.isActive), ...plans.filter(p => !p.isActive)];

    // Through Paddle a paid plan sells only with its Paddle price.
    const unpriced =
        billingProvider() === "paddle" ? plans.filter(p => p.isActive && p.isPublic && !planOnSale(p)) : [];
    // The Paddle checklist calls Paddle, so only when its section is opened from its link.
    const paddleStatus =
        canAccess && panel === "payments"
            ? await getPaddleSetupStatus(plans.filter(p => p.isActive && p.priceCents > 0))
            : null;
    // The store versions come from the Marketplace and Open VSX: only with Access open.
    const releases =
        panel === "access"
            ? await Promise.all([getPublishedVersions(), currentRequiredExtensionVersion(policy)]).then(
                  ([published, required]) => ({ published, required }),
              )
            : null;

    return (
        <>
            <PageHeader
                flat
                title={isNew || !selected ? "New plan" : selected.name}
                badges={
                    <>
                        {selected && !isNew && <Tag>{selected.code}</Tag>}
                        <span className="qdb-tag qdb-tag-ok" data-count="*" data-count-suffix="enabled" aria-live="polite">
                            {selected && !isNew ? enabledCount(selected) : newDefaults} / {total} enabled
                        </span>
                        {selected && !isNew && selected.isDefault && <Badge tone="teal">Default</Badge>}
                        {selected && !isNew && selected.isTrialPlan && policy.trial.enabled && <Badge tone="sky">Trial</Badge>}
                        {selected && !isNew && selected.isActive && !selected.isPublic && <Badge tone="slate">Hidden</Badge>}
                        {selected && !isNew && !selected.isActive && <Badge tone="amber">Archived</Badge>}
                    </>
                }
                description="Choose which QuickDB tools and actions members on this plan can use in VS Code, the desktop app and through AI agents."
                actions={
                    (isNew || selected) && (
                        <SubmitButton form={PLAN_FORM_ID} pendingLabel="Saving">
                            {isNew || !selected ? "Create plan" : "Save permissions"}
                        </SubmitButton>
                    )
                }
            />

            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            {billingProvider() === null && plans.some(p => p.isActive && p.isPublic && p.priceCents > 0) && (
                <div className="qdb-alert qdb-alert-warn">
                    <Icon name="alert" />
                    <span>
                        Online payment isn&apos;t set up, so members can&apos;t buy paid plans: they show as &ldquo;Not on
                        sale yet&rdquo;.{" "}
                        {canAccess && (
                            <Link href={PADDLE_SETUP} className="qdb-link" scroll={false}>
                                Set up Paddle
                            </Link>
                        )}
                    </span>
                </div>
            )}
            {unpriced.length > 0 && panel !== "payments" && (
                <div className="qdb-alert qdb-alert-warn">
                    <Icon name="alert" />
                    <span>
                        {unpriced.map(p => p.name).join(", ")} {unpriced.length === 1 ? "has" : "have"} no Paddle price,
                        so {unpriced.length === 1 ? "it shows" : "they show"} as &ldquo;Not on sale yet&rdquo;.{" "}
                        {canAccess && (
                            <Link href={PADDLE_SETUP} className="qdb-link" scroll={false}>
                                Create the prices in Paddle setup
                            </Link>
                        )}
                    </span>
                </div>
            )}

            <nav className="qdb-tabs" aria-label="Plans">
                {ordered.map(p => (
                    <Link
                        key={p.id}
                        href={adminPlanPath(p.id)}
                        className={`qdb-tab${p.isActive ? "" : " qdb-tab-muted"}`}
                        aria-current={!isNew && selected?.id === p.id ? "page" : undefined}
                        scroll={false}
                    >
                        <span>{p.name}</span>
                        <Tag>
                            {enabledCount(p)}/{total}
                        </Tag>
                    </Link>
                ))}
                <Link
                    href={adminPlanPath("new")}
                    className="qdb-tab"
                    aria-current={isNew || !selected ? "page" : undefined}
                    scroll={false}
                >
                    <Icon name="plus" />
                    <span>New plan</span>
                </Link>
            </nav>

            <PlanEditor
                key={isNew || !selected ? "new" : selected.id}
                action={isNew || !selected ? "/api/quickdb/admin/plans" : `/api/quickdb/admin/plans/${encodeURIComponent(selected.id)}`}
                csrfToken={session.csrfToken}
                plan={isNew ? undefined : selected}
                customFeatures={customFeatures}
            />

            {selected && !isNew && <PlanStatus plan={selected} csrfToken={session.csrfToken} deleteBlocker={deleteBlocker} />}

            {(canAccess || canCustom) && (
                <section className="qdb-acc-group" aria-label="Workspace settings">
                    {canAccess && (
                        <PaddleSetup csrfToken={session.csrfToken} status={paddleStatus} open={panel === "payments"} />
                    )}
                    {canAccess && (
                        <AccessSettings
                            csrfToken={session.csrfToken}
                            policy={policy}
                            plans={activePlans}
                            releases={releases}
                            open={panel === "access"}
                        />
                    )}
                    {canCustom && (
                        <CustomFeatures csrfToken={session.csrfToken} features={customFeatures} open={panel === "custom"} />
                    )}
                </section>
            )}
        </>
    );
}
