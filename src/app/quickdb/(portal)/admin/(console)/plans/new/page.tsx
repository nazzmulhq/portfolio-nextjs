import type { Metadata } from "next";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import PlanForm from "@src/components/quickdb-portal/PlanForm";
import { PageHeader } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Create plan" };

export default async function AdminNewPlanPage({ searchParams }: PageProps<"/quickdb/admin/plans/new">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.subscriptions.manage");

    return (
        <>
            <PageHeader
                title="Create plan"
                eyebrow="Admin console"
                description="New plans start visible to members. Hide them to grant them only from the admin console."
                crumbs={[{ href: "/quickdb/admin/plans", label: "Plans" }]}
            />
            <Flash error={firstParam(params.error) ?? null} />
            <PlanForm action="/api/quickdb/admin/plans" csrfToken={session.csrfToken} />
        </>
    );
}
