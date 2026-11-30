import { NextRequest } from "next/server";
import { apiError, apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { cancelActiveSubscription } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const ok = await cancelActiveSubscription(ctx.user.id);
        if (!ok) {
            return apiError(404, "NO_ACTIVE_SUBSCRIPTION", "No active subscription found.");
        }
        return apiJson({ ok: true, cancel_at_period_end: true });
    });
}
