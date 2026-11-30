import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { createPlan } from "@src/lib/qdb/services/planCatalogService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.subscriptions.manage",
            errorRedirectBase: "/quickdb/admin/plans/new",
        },
        async ({ session, form, ipAddress }) => {
            const result = await createPlan({ form, actorUserId: session.user.id, ipAddress });
            if (!result.ok) {
                return redirect303(`/quickdb/admin/plans/new?error=${encodeURIComponent(result.message)}`);
            }
            return redirect303(`/quickdb/admin/plans/${result.planId}?ok=plan_created`);
        },
    );
}
