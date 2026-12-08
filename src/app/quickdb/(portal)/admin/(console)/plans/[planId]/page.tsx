import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatNumber } from "@src/components/quickdb-portal/format";
import PlanForm from "@src/components/quickdb-portal/PlanForm";
import { Badge, CsrfInput, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { getPlanForAdmin } from "@src/lib/qdb/services/planCatalogService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Edit plan" };

export default async function AdminEditPlanPage({ params, searchParams }: PageProps<"/quickdb/admin/plans/[planId]">) {
    const { planId } = await params;
    const query = await searchParams;
    const session = await requireAdminPortalSession("admin.subscriptions.manage");
    const plan = await getPlanForAdmin(planId);
    if (!plan) notFound();

    const action = `/api/quickdb/admin/plans/${plan.id}`;

    return (
        <>
            <PageHeader
                title={plan.name}
                eyebrow="Admin console"
                description={
                    <>
                        <span className="qdb-data">{plan.code}</span>, {formatNumber(plan.activeSubscribers)} active{" "}
                        {plan.activeSubscribers === 1 ? "subscriber" : "subscribers"}.{" "}
                        <Link href={`/quickdb/admin/subscriptions?plan=${plan.code}`} className="qdb-link">
                            View subscribers
                        </Link>
                    </>
                }
                crumbs={[{ href: "/quickdb/admin/plans", label: "Plans" }]}
                actions={
                    <>
                        {plan.isDefault && <Badge tone="green">Default plan</Badge>}
                        {!plan.isActive && <Badge tone="amber">Archived</Badge>}
                        {plan.isActive && !plan.isDefault && (
                            <form method="post" action={action} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="make_default" />
                                <SubmitButton variant="secondary" pendingLabel="Saving">
                                    Make default
                                </SubmitButton>
                            </form>
                        )}
                    </>
                }
            />
            <Flash ok={firstParam(query.ok) ?? null} error={firstParam(query.error) ?? null} />

            <PlanForm action={action} csrfToken={session.csrfToken} plan={plan} />

            <Panel
                title={plan.isActive ? "Archive this plan" : "Restore this plan"}
                description={
                    plan.isActive
                        ? "Archived plans disappear from sign-up and billing. Members already on it keep it until it ends."
                        : "Makes the plan available again wherever it's marked visible."
                }
                tone={plan.isActive ? "danger" : undefined}
            >
                <form method="post" action={action}>
                    <CsrfInput token={session.csrfToken} />
                    <input type="hidden" name="action" value={plan.isActive ? "archive" : "restore"} />
                    {plan.isActive ? (
                        <SubmitButton variant="danger" confirmLabel="Click again to archive" pendingLabel="Archiving">
                            Archive plan
                        </SubmitButton>
                    ) : (
                        <SubmitButton variant="secondary" pendingLabel="Restoring">
                            Restore plan
                        </SubmitButton>
                    )}
                </form>
            </Panel>
        </>
    );
}
