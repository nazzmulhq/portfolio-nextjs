import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { adminSetPlanTool } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

/** Feature matrix cell: sets one tool, permission or custom feature on or off for one plan (the form sends the state it wants). */
export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        {
            requireAdminPermission: "admin.features.manage",
            errorRedirectBase: "/quickdb/admin/features",
        },
        async ({ session, form, ipAddress }) => {
            const ok = await adminSetPlanTool({
                actorUserId: session.user.id,
                planId: form.plan_id ?? "",
                featureKey: form.feature_key ?? "",
                enabled: form.enabled === "on",
                ipAddress,
            });
            const anchor = form.feature_key && /^[a-z][a-z0-9_]*$/.test(form.feature_key) ? `#feature-${form.feature_key}` : "";
            return redirect303(`/quickdb/admin/features?${ok ? "ok=feature_toggled" : "error=invalid_tool"}${anchor}`);
        },
    );
}
