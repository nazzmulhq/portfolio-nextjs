import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { adminSetUserActiveState } from "@src/lib/qdb/services/adminService";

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
            errorRedirectBase: `/quickdb/admin/users/${encodeURIComponent(userId)}`,
        },
        async ({ session, ipAddress }) => {
            await adminSetUserActiveState({
                actorUserId: session.user.id,
                targetUserId: userId,
                isActive: true,
                ipAddress,
            });
            return redirect303(`/quickdb/admin/users/${encodeURIComponent(userId)}?ok=activated`);
        },
    );
}
