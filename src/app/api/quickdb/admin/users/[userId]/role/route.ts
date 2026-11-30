import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { adminAssignRole } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/users/[userId]/role">,
) {
    const { userId } = await ctx.params;
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.users.manage",
            errorRedirectBase: `/quickdb/admin/users/${encodeURIComponent(userId)}`,
        },
        async ({ session, form, ipAddress }) => {
            const roleCode = (form.role_code || "").trim();
            if (!["super_admin", "admin", "support", "user"].includes(roleCode)) {
                return redirect303(`/quickdb/admin/users/${encodeURIComponent(userId)}?error=invalid_role`);
            }
            await adminAssignRole({
                actorUserId: session.user.id,
                targetUserId: userId,
                roleCode,
                ipAddress,
            });
            return redirect303(`/quickdb/admin/users/${encodeURIComponent(userId)}?ok=role_assigned`);
        },
    );
}
