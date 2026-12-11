import { NextRequest } from "next/server";
import { readExtAuthTxFromRequest, redirect303 } from "../http";
import { advanceOnboarding } from "../services/onboardingService";
import { hasAdminAccess, type WebSessionContext } from "../services/types";
import { clearPlanPick, QDB_PLAN_PICK_COOKIE_NAME, readPlanPick } from "../planPick";
import { ADMIN_HOME, billingPathForPlan, MEMBER_HOME } from "../portalPaths";

/**
 * Destination once onboarding is fully complete. A plan picked on the public
 * plans page before signing in (planPick.ts) opens Plan & billing with its
 * checkout open, unless the member just chose a plan in the plan step
 * (`usePick: false`).
 */
export function completedOnboardingRedirect(
    req: NextRequest,
    session: WebSessionContext,
    opts: { usePick?: boolean } = {},
) {
    if (readExtAuthTxFromRequest(req)) return redirect303("/quickdb/extension/callback");
    const pick = opts.usePick === false ? null : readPlanPick(req.cookies.get(QDB_PLAN_PICK_COOKIE_NAME)?.value);
    if (pick) return clearPlanPick(redirect303(billingPathForPlan(pick)));
    if (hasAdminAccess(session.user)) return redirect303(ADMIN_HOME);
    return redirect303(`${MEMBER_HOME}?ok=welcome`);
}

export async function redirectToNextOnboardingStep(input: {
    req: NextRequest;
    session: WebSessionContext;
    ipAddress: string;
}) {
    const outcome = await advanceOnboarding({
        userId: input.session.user.id,
        ipAddress: input.ipAddress,
    });
    if (outcome.next === "done") {
        return completedOnboardingRedirect(input.req, input.session);
    }
    return redirect303(`/quickdb/onboarding/${outcome.next}`);
}
