import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { billingCheckoutFlexibleSchema } from "@src/lib/qdb/sanitize";
import {
    createCheckoutSessionForPlan,
    resolvePlanCodeFromCheckoutInput,
} from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const raw = await parseJsonBody(req);
        const parsed = billingCheckoutFlexibleSchema.safeParse(raw);
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", "Invalid plan_code or package_code.");
        }

        const planCode = resolvePlanCodeFromCheckoutInput(parsed.data);
        const cfg = getQdbConfig();
        const checkout = await createCheckoutSessionForPlan({
            userId: ctx.user.id,
            userEmail: ctx.user.email,
            planCode,
            successUrl: `${cfg.siteUrl}/quickdb/onboarding/step-3/complete?session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${cfg.siteUrl}/quickdb/admin/settings/billing`,
        });

        return apiJson({
            checkout_url: checkout.checkoutUrl,
            session_id: checkout.sessionId,
            simulated: checkout.isDevSimulated,
        });
    });
}
