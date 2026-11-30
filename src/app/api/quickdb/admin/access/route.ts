import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { updatePlatformPolicyFromForm } from "@src/lib/qdb/services/platformSettingsService";

export const dynamic = "force-dynamic";

const ACCESS_PAGE = "/quickdb/admin/access";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.settings.manage", errorRedirectBase: ACCESS_PAGE },
        async ({ session, form, ipAddress }) => {
            const result = await updatePlatformPolicyFromForm({
                form,
                actorUserId: session.user.id,
                ipAddress,
            });
            if (!result.ok) {
                return redirect303(`${ACCESS_PAGE}?error=${encodeURIComponent(result.message)}`);
            }
            return redirect303(`${ACCESS_PAGE}?ok=policy_saved`);
        },
    );
}
