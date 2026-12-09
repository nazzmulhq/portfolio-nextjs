import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { adminSetUserActiveState } from "@src/lib/qdb/services/adminService";
import { adminUserPath } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/users/[userId]/activate">,
) {
    const { userId } = await ctx.params;
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.users.manage",
            errorRedirectBase: adminUserPath(userId),
        },
        async ({ session, ipAddress }) => {
            await adminSetUserActiveState({
                actorUserId: session.user.id,
                targetUserId: userId,
                isActive: true,
                ipAddress,
            });
            return redirect303(`${adminUserPath(userId)}&ok=activated`);
        },
    );
}
