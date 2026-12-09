import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { revokeAllUserSessions } from "@src/lib/qdb/services/sessionService";
import { adminUserPath } from "@src/lib/qdb/portalPaths";
import { recordAuditLog } from "@src/lib/qdb/services/userService";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/users/[userId]/revoke-all">,
) {
    const { userId } = await ctx.params;
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.devices.manage",
            errorRedirectBase: adminUserPath(userId),
        },
        async ({ session, ipAddress }) => {
            await revokeAllUserSessions(userId);
            await recordAuditLog({
                actorUserId: session.user.id,
                targetUserId: userId,
                action: "ADMIN_REVOKE_ALL_SESSIONS",
                resourceType: "users",
                resourceId: userId,
                ipAddress,
            });
            return redirect303(`${adminUserPath(userId)}&ok=revoked_all`);
        },
    );
}
