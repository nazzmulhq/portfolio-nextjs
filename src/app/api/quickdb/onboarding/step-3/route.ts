import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { readExtAuthTxFromRequest, redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { onboardingStep3Schema } from "@src/lib/qdb/sanitize";
import { activateFreePlanAndCompleteOnboarding } from "@src/lib/qdb/services/onboardingService";
import { createCheckoutSessionForPlan } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/onboarding/step-3" },
        async ({ session, form, ipAddress }) => {
            const parsed = onboardingStep3Schema.safeParse({
                plan_code: form.plan_code,
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                return redirect303("/quickdb/onboarding/step-3?error=invalid_plan");
            }

            const extAuthTxId = readExtAuthTxFromRequest(req);

            if (parsed.data.plan_code === "free") {
                const freeOutcome = await activateFreePlanAndCompleteOnboarding({
                    userId: session.user.id,
                    ipAddress,
                });
                if (!freeOutcome.ok) {
                    return redirect303(freeOutcome.redirectTo);
                }
                if (extAuthTxId) {
                    return redirect303("/quickdb/extension/callback");
                }
                return redirect303("/quickdb/dashboard");
            }

            const cfg = getQdbConfig();
            const checkout = await createCheckoutSessionForPlan({
                userId: session.user.id,
                userEmail: session.user.email,
                planCode: parsed.data.plan_code,
                successUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/complete?session_id={CHECKOUT_SESSION_ID}`,
                cancelUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3?canceled=1`,
                extAuthTxId,
            });

            return redirect303(checkout.checkoutUrl);
        },
    );
}
