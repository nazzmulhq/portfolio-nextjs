import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import {
    deletePlan,
    makeDefaultPlan,
    setPlanArchived,
    updatePlan,
} from "@src/lib/qdb/services/planCatalogService";
import { ADMIN_PLANS, adminPlanPath, withFlash } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const OK_CODES: Record<string, string> = {
    update: "plan_saved",
    archive: "plan_archived",
    restore: "plan_restored",
    make_default: "default_plan_set",
    delete: "plan_deleted",
};

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/plans/[planId]">,
) {
    const { planId } = await ctx.params;
    const detailPath = adminPlanPath(planId);

    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.subscriptions.manage", errorRedirectBase: detailPath },
        async ({ session, form }) => {
            const actor = { planId, actorUserId: session.user.id };
            const action = form.action || "update";

            let result: { ok: true } | { ok: false; message: string };
            if (action === "archive" || action === "restore") {
                result = await setPlanArchived({ ...actor, archived: action === "archive" });
            } else if (action === "make_default") {
                result = await makeDefaultPlan(actor);
            } else if (action === "update") {
                result = await updatePlan({ ...actor, form });
            } else if (action === "delete") {
                result = await deletePlan(actor);
                // The plan page is gone once it succeeds.
                if (result.ok) return redirect303(withFlash(ADMIN_PLANS, "ok", OK_CODES.delete));
            } else {
                return redirect303(detailPath);
            }

            if (!result.ok) {
                return redirect303(withFlash(detailPath, "error", result.message));
            }
            return redirect303(withFlash(detailPath, "ok", OK_CODES[action]));
        },
    );
}
