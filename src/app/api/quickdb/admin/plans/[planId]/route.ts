import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import {
    deletePlan,
    makeDefaultPlan,
    setPlanArchived,
    updatePlan,
} from "@src/lib/qdb/services/planCatalogService";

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
    const detailPath = `/quickdb/admin/plans/${encodeURIComponent(planId)}`;

    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.subscriptions.manage", errorRedirectBase: detailPath },
        async ({ session, form, ipAddress }) => {
            const actor = { planId, actorUserId: session.user.id, ipAddress };
            const action = form.action || "update";
            const returnTo = form.return_to === "list" ? "/quickdb/admin/plans" : detailPath;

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
                if (result.ok) return redirect303(`/quickdb/admin/plans?ok=${OK_CODES.delete}`);
            } else {
                return redirect303(returnTo);
            }

            if (!result.ok) {
                return redirect303(`${returnTo}?error=${encodeURIComponent(result.message)}`);
            }
            return redirect303(`${returnTo}?ok=${OK_CODES[action]}`);
        },
    );
}
