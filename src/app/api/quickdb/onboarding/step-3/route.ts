import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { readExtAuthTxFromRequest, redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { clearPlanPick } from "@src/lib/qdb/planPick";
import { completedOnboardingRedirect } from "@src/lib/qdb/routers/onboardingRedirect";
import { onboardingStep3Schema } from "@src/lib/qdb/sanitize";
import { findActivePlan } from "@src/lib/qdb/services/entitlementService";
import {
    activateNoPaymentPlanAndCompleteOnboarding,
    completeOnboardingWithDefaultPlan,
    getRequiredOnboardingStep,
    hasRunningPlan,
} from "@src/lib/qdb/services/onboardingService";
import {
    getPlatformPolicy,
    isPlanStepRequired,
} from "@src/lib/qdb/services/platformPolicyService";
import { createCheckoutSessionForPlan, planOnSale } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/onboarding/step-3" },
        async ({ session, form, ipAddress }) => {
            const policy = await getPlatformPolicy();
            const pending = getRequiredOnboardingStep(session.user, policy);
            if (!pending) {
                return completedOnboardingRedirect(req, session);
            }
            if (pending !== "step-3") {
                return redirect303(`/quickdb/onboarding/${pending}`);
            }

            // No plan choice required: finish on the admin-configured default plan.
            if (!isPlanStepRequired(policy, session.user) || (await hasRunningPlan(session.user.id))) {
                await completeOnboardingWithDefaultPlan({ userId: session.user.id, ipAddress });
                return completedOnboardingRedirect(req, session);
            }

            const parsed = onboardingStep3Schema.safeParse({
                plan_code: form.plan_code,
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                return redirect303("/quickdb/onboarding/step-3?error=invalid_plan");
            }

            const plan = await findActivePlan(parsed.data.plan_code);
            if (!plan || !plan.isPublic) {
                return redirect303("/quickdb/onboarding/step-3?error=invalid_plan");
            }

            if (plan.priceCents === 0) {
                const outcome = await activateNoPaymentPlanAndCompleteOnboarding({
                    userId: session.user.id,
                    planCode: plan.code,
                    ipAddress,
                });
                if (!outcome.ok) {
                    const suffix = outcome.error ? `?error=${outcome.error}` : "";
                    return redirect303(`${outcome.redirectTo}${suffix}`);
                }
                // The member chose here, so a plan picked before signing in is settled.
                return clearPlanPick(completedOnboardingRedirect(req, session, { usePick: false }));
            }

            if (!planOnSale(plan)) {
                return redirect303("/quickdb/onboarding/step-3?error=payments_unavailable");
            }
            const cfg = getQdbConfig();
            const checkout = await createCheckoutSessionForPlan({
                userId: session.user.id,
                userEmail: session.user.email,
                userName: session.user.name,
                planCode: plan.code,
                successUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/complete?session_id={CHECKOUT_SESSION_ID}`,
                cancelUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3?canceled=1`,
                extAuthTxId: readExtAuthTxFromRequest(req),
            });

            return clearPlanPick(redirect303(checkout.checkoutUrl));
        },
    );
}
