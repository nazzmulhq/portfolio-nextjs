import { NextRequest } from "next/server";
import { apiError, apiJson } from "@src/lib/qdb/http";
import { extractClientIp } from "@src/lib/qdb/rateLimit";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { activateTrialForUser } from "@src/lib/qdb/services/trialService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const ip = extractClientIp(req);
        const result = await activateTrialForUser({
            userId: ctx.user.id,
            ipAddress: ip,
        });

        if (!result.ok) {
            return apiError(result.status, result.code, result.message);
        }

        return apiJson({
            ok: true,
            plan: result.plan,
            status: result.status,
            trial_ends_at: result.trial_ends_at,
            days: result.trial_days,
            trial_days: result.trial_days,
        });
    });
}
