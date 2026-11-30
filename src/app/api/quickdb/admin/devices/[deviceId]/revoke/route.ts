import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { validateSafeRelativeRedirect } from "@src/lib/qdb/security";
import { adminRevokeDevice } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/devices/[deviceId]/revoke">,
) {
    const { deviceId } = await ctx.params;
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.devices.manage",
            errorRedirectBase: "/quickdb/admin/devices",
        },
        async ({ session, form, ipAddress }) => {
            await adminRevokeDevice({
                actorUserId: session.user.id,
                deviceId,
                ipAddress,
            });
            const back = form.return_to?.startsWith("/quickdb/admin/users/")
                ? validateSafeRelativeRedirect(form.return_to, "/quickdb/admin/devices")
                : "/quickdb/admin/devices";
            return redirect303(`${back}?ok=device_revoked`);
        },
    );
}
