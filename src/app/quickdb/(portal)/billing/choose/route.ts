import { NextRequest } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, redirect303 } from "@src/lib/qdb/http";
import { setPlanPick } from "@src/lib/qdb/planPick";
import { billingPathForPlan, PUBLIC_PLANS } from "@src/lib/qdb/portalPaths";
import { planCodeSchema } from "@src/lib/qdb/sanitize";
import { findActivePlan } from "@src/lib/qdb/services/entitlementService";
import { getRequiredOnboardingStep } from "@src/lib/qdb/services/onboardingService";
import { getPlatformPolicy, plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

/**
 * A plan button on the public plans page. Signed-in members go straight to
 * Plan & billing with the plan's checkout open; everyone else signs in first,
 * with the plan remembered in a short-lived cookie (planPick.ts) that sign-in
 * and onboarding turn into the same Plan & billing address. Nothing is bought
 * here: checkout still takes a signed-in POST with its CSRF token.
 */
export async function GET(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const policy = await getPlatformPolicy();
    if (!plansVisibleToMembers(policy)) return redirect303(PUBLIC_PLANS);

    const code = planCodeSchema.safeParse(req.nextUrl.searchParams.get("plan") ?? "");
    const plan = code.success ? await findActivePlan(code.data) : null;
    if (!plan || !plan.isPublic) return redirect303(`${PUBLIC_PLANS}?error=invalid_plan`);

    const session = await getWebSessionByToken(req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value);
    if (session && session.user.isActive && !getRequiredOnboardingStep(session.user, policy)) {
        return redirect303(billingPathForPlan(plan.code));
    }
    // Signed out, or still onboarding: the pick waits in the cookie.
    return setPlanPick(redirect303(session && session.user.isActive ? billingPathForPlan(plan.code) : "/quickdb/login"), plan.code);
}
