import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { adminTogglePlanFeature } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/features/[featureId]/toggle">,
) {
    const { featureId } = await ctx.params;
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.features.manage",
            errorRedirectBase: "/quickdb/admin/features",
        },
        async ({ session, ipAddress }) => {
            await adminTogglePlanFeature({
                actorUserId: session.user.id,
                featureId,
                ipAddress,
            });
            return redirect303("/quickdb/admin/features?ok=feature_toggled");
        },
    );
}
