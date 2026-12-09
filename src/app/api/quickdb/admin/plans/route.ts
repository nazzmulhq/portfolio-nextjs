import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { createPlan } from "@src/lib/qdb/services/planCatalogService";
import { adminPlanPath, withFlash } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.subscriptions.manage",
            errorRedirectBase: adminPlanPath("new"),
        },
        async ({ session, form }) => {
            const result = await createPlan({ form, actorUserId: session.user.id });
            if (!result.ok) {
                return redirect303(withFlash(adminPlanPath("new"), "error", result.message));
            }
            return redirect303(withFlash(adminPlanPath(result.planId), "ok", "plan_created"));
        },
    );
}
