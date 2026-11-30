import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { markDevCheckoutPaid } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        return redirect303("/quickdb/onboarding/step-3?error=dev_checkout_disabled");
    }

    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/onboarding/step-3" },
        async ({ session, form }) => {
            const sessionId = (form.session_id || "").trim();
            if (!sessionId) {
                return redirect303("/quickdb/onboarding/step-3?error=missing_session");
            }
            const ok = await markDevCheckoutPaid(sessionId, session.user.id);
            if (!ok) {
                return redirect303("/quickdb/onboarding/step-3?error=checkout_expired");
            }
            return redirect303(
                `/quickdb/onboarding/step-3/complete?session_id=${encodeURIComponent(sessionId)}`,
            );
        },
    );
}
