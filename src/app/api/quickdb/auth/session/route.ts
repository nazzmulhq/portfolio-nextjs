import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        return apiJson({
            valid: true,
            user_id: ctx.user.id,
            device_id: ctx.deviceId,
            session_id: ctx.sessionId,
            onboarding_completed: ctx.user.onboardingCompleted,
        });
    });
}
