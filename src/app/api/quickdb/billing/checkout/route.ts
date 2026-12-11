import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { billingCheckoutFlexibleSchema } from "@src/lib/qdb/sanitize";
import {
    getPlatformPolicy,
    plansVisibleToMembers,
} from "@src/lib/qdb/services/platformPolicyService";
import {
    createCheckoutSessionForPlan,
    planOnSale,
    resolvePurchasablePlan,
} from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const policy = await getPlatformPolicy();
        if (!plansVisibleToMembers(policy)) {
            return apiError(403, "PLANS_DISABLED", "Plans are managed by your administrator.");
        }

        const raw = await parseJsonBody(req);
        const parsed = billingCheckoutFlexibleSchema.safeParse(raw);
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", "Invalid plan_code or package_code.");
        }

        const plan = await resolvePurchasablePlan(parsed.data);
        if (!plan) {
            return apiError(404, "PLAN_NOT_FOUND", "That plan is not available for purchase.");
        }

        if (!planOnSale(plan)) {
            return apiError(409, "PAYMENTS_UNAVAILABLE", "That plan can't be bought online yet.");
        }

        const cfg = getQdbConfig();
        const checkout = await createCheckoutSessionForPlan({
            userId: ctx.user.id,
            userEmail: ctx.user.email,
            userName: ctx.user.name,
            planCode: plan.code,
            successUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/complete?session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${cfg.siteUrl}/quickdb/settings/billing`,
        });

        return apiJson({
            checkout_url: checkout.checkoutUrl,
            session_id: checkout.sessionId,
            simulated: checkout.isDevSimulated,
            plan_code: plan.code,
        });
    });
}
