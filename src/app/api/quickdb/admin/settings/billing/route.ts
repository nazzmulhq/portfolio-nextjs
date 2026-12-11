import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { planCodeSchema } from "@src/lib/qdb/sanitize";
import {
    findActivePlan,
    getUserEffectivePlanLimits,
} from "@src/lib/qdb/services/entitlementService";
import { activateNoPaymentPlanAndCompleteOnboarding } from "@src/lib/qdb/services/onboardingService";
import {
    getPlatformPolicy,
    plansVisibleToMembers,
} from "@src/lib/qdb/services/platformPolicyService";
import {
    cancelActiveSubscription,
    createBillingPortalUrl,
    createCheckoutSessionForPlan,
    planOnSale,
} from "@src/lib/qdb/services/stripeService";
import { PROFILE_PAGE } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const BILLING_PATH = "/quickdb/settings/billing";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: BILLING_PATH },
        async ({ session, form, ipAddress }) => {
            const cfg = getQdbConfig();
            const action = form.action;
            const policy = await getPlatformPolicy();

            if (action === "portal") {
                const portal = await createBillingPortalUrl({
                    userId: session.user.id,
                    returnUrl: `${cfg.siteUrl}${BILLING_PATH}`,
                });
                return redirect303(portal.simulated ? `${BILLING_PATH}?error=portal_unavailable` : portal.url);
            }

            if (action === "cancel") {
                const ok = await cancelActiveSubscription(session.user.id);
                return redirect303(
                    ok ? `${BILLING_PATH}?ok=canceled_at_period_end` : `${BILLING_PATH}?error=no_active_subscription`,
                );
            }

            if (!plansVisibleToMembers(policy)) {
                return redirect303(`${PROFILE_PAGE}?error=plans_disabled`);
            }

            const code = planCodeSchema.safeParse(form.plan_code ?? "");
            const plan = code.success ? await findActivePlan(code.data) : null;
            if (!plan || !plan.isPublic) {
                return redirect303(`${BILLING_PATH}?error=invalid_plan`);
            }

            if (action === "checkout" && plan.priceCents > 0) {
                if (!planOnSale(plan)) {
                    return redirect303(`${BILLING_PATH}?error=payments_unavailable&plan=${encodeURIComponent(plan.code)}`);
                }
                const checkout = await createCheckoutSessionForPlan({
                    userId: session.user.id,
                    userEmail: session.user.email,
                    userName: session.user.name,
                    planCode: plan.code,
                    successUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/complete?session_id={CHECKOUT_SESSION_ID}`,
                    cancelUrl: `${cfg.siteUrl}${BILLING_PATH}?canceled=1`,
                });
                return redirect303(checkout.checkoutUrl);
            }

            if (action === "switch_free" && plan.priceCents === 0) {
                // Moving off a running paid subscription goes through cancellation so
                // Paddle or Stripe stops billing; a direct switch is only for free-to-free moves.
                const current = await getUserEffectivePlanLimits(session.user.id);
                const runningPaid =
                    current.isPaid && (current.status === "active" || current.status === "trialing");
                if (runningPaid) {
                    return redirect303(`${BILLING_PATH}?error=cancel_paid_first`);
                }
                const outcome = await activateNoPaymentPlanAndCompleteOnboarding({
                    userId: session.user.id,
                    planCode: plan.code,
                    ipAddress,
                });
                return redirect303(
                    outcome.ok ? `${BILLING_PATH}?ok=plan_switched` : `${BILLING_PATH}?error=invalid_plan`,
                );
            }

            return redirect303(BILLING_PATH);
        },
    );
}
