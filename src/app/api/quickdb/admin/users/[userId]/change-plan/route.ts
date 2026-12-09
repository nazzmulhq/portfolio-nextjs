import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { planCodeSchema } from "@src/lib/qdb/sanitize";
import { AdminActionError, adminChangeUserPlan } from "@src/lib/qdb/services/adminService";
import { adminUserPath } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const DURATIONS: Record<string, number | null> = {
    "30": 30,
    "90": 90,
    "365": 365,
    never: null,
};

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/users/[userId]/change-plan">,
) {
    const { userId } = await ctx.params;
    const base = adminUserPath(userId);
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.subscriptions.manage", errorRedirectBase: base },
        async ({ session, form, ipAddress }) => {
            const planCode = planCodeSchema.safeParse(form.plan_code ?? "");
            const duration = form.duration ?? "never";
            if (!planCode.success || !Object.hasOwn(DURATIONS, duration)) {
                return redirect303(`${base}&error=invalid_plan`);
            }
            try {
                await adminChangeUserPlan({
                    actorUserId: session.user.id,
                    targetUserId: userId,
                    planCode: planCode.data,
                    durationDays: DURATIONS[duration],
                    ipAddress,
                });
            } catch (error) {
                if (error instanceof AdminActionError) {
                    return redirect303(`${base}&error=${error.code}`);
                }
                throw error;
            }
            return redirect303(`${base}&ok=plan_changed`);
        },
    );
}
