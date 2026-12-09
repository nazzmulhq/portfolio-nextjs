import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { AdminActionError, adminSetUserRole } from "@src/lib/qdb/services/adminService";
import { adminUserPath } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/users/[userId]/role">,
) {
    const { userId } = await ctx.params;
    const base = adminUserPath(userId);
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.users.manage", errorRedirectBase: base },
        async ({ session, form, ipAddress }) => {
            const roleCode = (form.role_code || "").trim();
            if (!["super_admin", "admin", "support", "user"].includes(roleCode)) {
                return redirect303(`${base}&error=invalid_role`);
            }
            try {
                await adminSetUserRole({
                    actorUserId: session.user.id,
                    actorRoles: session.user.roles,
                    targetUserId: userId,
                    roleCode,
                    ipAddress,
                });
            } catch (error) {
                if (error instanceof AdminActionError) {
                    return redirect303(`${base}&error=${error.code}`);
                }
                throw error;
            }
            return redirect303(`${base}&ok=role_assigned`);
        },
    );
}
