import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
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
        async ({ session, ipAddress }) => {
            await adminRevokeDevice({
                actorUserId: session.user.id,
                deviceId,
                ipAddress,
            });
            return redirect303("/quickdb/admin/devices?ok=device_revoked");
        },
    );
}
