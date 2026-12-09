import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { updatePlatformPolicyFromForm } from "@src/lib/qdb/services/platformSettingsService";
import { ADMIN_PLANS, withFlash } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const ACCESS_PAGE = `${ADMIN_PLANS}?panel=access`;

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.settings.manage", errorRedirectBase: ACCESS_PAGE },
        async ({ session, form }) => {
            const result = await updatePlatformPolicyFromForm({
                form,
                actorUserId: session.user.id,
            });
            if (!result.ok) {
                return redirect303(withFlash(ACCESS_PAGE, "error", result.message));
            }
            return redirect303(withFlash(ACCESS_PAGE, "ok", "policy_saved"));
        },
    );
}
