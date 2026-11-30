import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        return apiJson({
            id: ctx.user.id,
            email: ctx.user.email,
            name: ctx.user.name,
            designation: ctx.user.designation,
            onboarding_completed: ctx.user.onboardingCompleted,
            terms_accepted_at: ctx.user.termsAcceptedAt,
            roles: ctx.user.roles,
        });
    });
}
