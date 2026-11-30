import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { adminChangeUserPlan } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/users/[userId]/change-plan">,
) {
    const { userId } = await ctx.params;
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.subscriptions.manage",
            errorRedirectBase: `/quickdb/admin/users/${encodeURIComponent(userId)}`,
        },
        async ({ session, form, ipAddress }) => {
            const planCode = form.plan_code;
            if (planCode !== "free" && planCode !== "pro" && planCode !== "enterprise") {
                return redirect303(`/quickdb/admin/users/${encodeURIComponent(userId)}?error=invalid_plan`);
            }
            await adminChangeUserPlan({
                actorUserId: session.user.id,
                targetUserId: userId,
                planCode,
                ipAddress,
            });
            return redirect303(`/quickdb/admin/users/${encodeURIComponent(userId)}?ok=plan_changed`);
        },
    );
}
