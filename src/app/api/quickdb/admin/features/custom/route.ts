import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import {
    createCustomFeature,
    deleteCustomFeature,
    updateCustomFeature,
} from "@src/lib/qdb/services/customFeatureService";
import { ADMIN_PLANS, withFlash } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const BACK = `${ADMIN_PLANS}?panel=custom`;

/** Custom plan features on the feature matrix: add (action=create), rename (update) or delete one. */
export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.features.manage", errorRedirectBase: BACK },
        async ({ session, form }) => {
            const actor = { actorUserId: session.user.id };
            const id = form.id ?? "";
            let result: { ok: true } | { ok: false; message: string };
            let okCode: string;
            switch (form.action) {
                case "create":
                    result = await createCustomFeature({ ...actor, form });
                    okCode = "custom_feature_created";
                    break;
                case "update":
                    result = await updateCustomFeature({ ...actor, id, form });
                    okCode = "custom_feature_saved";
                    break;
                case "delete":
                    result = await deleteCustomFeature({ ...actor, id });
                    okCode = "custom_feature_deleted";
                    break;
                default:
                    return redirect303(BACK);
            }
            if (!result.ok) return redirect303(withFlash(BACK, "error", result.message));
            return redirect303(withFlash(BACK, "ok", okCode));
        },
    );
}
