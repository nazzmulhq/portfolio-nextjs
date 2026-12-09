import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import {
    getUserEffectivePlanLimits,
    isTrialEligible,
} from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const [limits, trialEligible] = await Promise.all([
            getUserEffectivePlanLimits(ctx.user.id),
            isTrialEligible(ctx.user.id),
        ]);

        const role =
            ctx.user.roles.includes("super_admin") || ctx.user.roles.includes("admin")
                ? "admin"
                : ctx.user.roles[0] || "user";

        const userSummary = {
            id: ctx.user.id,
            email: ctx.user.email,
            name: ctx.user.name,
            designation: ctx.user.designation,
            company: ctx.user.onboardingMeta.organization || null,
            onboarding_completed: ctx.user.onboardingCompleted,
            terms_accepted_at: ctx.user.termsAcceptedAt,
            roles: ctx.user.roles,
            role,
        };

        return apiJson({
            ...userSummary,
            user: userSummary,
            plan: limits.planCode,
            status: limits.status,
            trial_eligible: trialEligible,
            trial_ends_at: limits.trialEndsAt,
            server_time: Math.floor(Date.now() / 1000),
        });
    });
}
