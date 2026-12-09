import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { validateSafeRelativeRedirect } from "@src/lib/qdb/security";
import { adminRevokeDevice } from "@src/lib/qdb/services/adminService";
import { ADMIN_HOME, withFlash } from "@src/lib/qdb/portalPaths";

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
            errorRedirectBase: ADMIN_HOME,
        },
        async ({ session, form }) => {
            await adminRevokeDevice({
                actorUserId: session.user.id,
                deviceId,
            });
            const back = form.return_to?.startsWith(`${ADMIN_HOME}?`)
                ? validateSafeRelativeRedirect(form.return_to, ADMIN_HOME)
                : ADMIN_HOME;
            return redirect303(withFlash(back, "ok", "device_revoked"));
        },
    );
}
