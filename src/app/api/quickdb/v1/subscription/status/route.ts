import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { getUserEffectivePlanLimits } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const plan = await getUserEffectivePlanLimits(ctx.user.id);
        return apiJson({
            plan: plan.planCode,
            status: plan.status,
            expires_at: plan.expiresAt,
            cancel_at_period_end: plan.cancelAtPeriodEnd,
        });
    });
}
