import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import {
    cancelActiveSubscription,
    createBillingPortalUrl,
    createCheckoutSessionForPlan,
} from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/admin/settings/billing" },
        async ({ session, form }) => {
            const cfg = getQdbConfig();
            const action = form.action;

            if (action === "checkout" && (form.plan_code === "pro" || form.plan_code === "enterprise")) {
                const checkout = await createCheckoutSessionForPlan({
                    userId: session.user.id,
                    userEmail: session.user.email,
                    planCode: form.plan_code,
                    successUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/complete?session_id={CHECKOUT_SESSION_ID}`,
                    cancelUrl: `${cfg.siteUrl}/quickdb/admin/settings/billing?canceled=1`,
                });
                return redirect303(checkout.checkoutUrl);
            }

            if (action === "portal") {
                const portal = await createBillingPortalUrl({
                    userId: session.user.id,
                    returnUrl: `${cfg.siteUrl}/quickdb/admin/settings/billing`,
                });
                return redirect303(portal.url);
            }

            if (action === "cancel") {
                await cancelActiveSubscription(session.user.id);
                return redirect303("/quickdb/admin/settings/billing?ok=canceled_at_period_end");
            }

            return redirect303("/quickdb/admin/settings/billing");
        },
    );
}
