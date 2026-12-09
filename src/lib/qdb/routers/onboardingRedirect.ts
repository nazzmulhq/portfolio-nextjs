import { NextRequest } from "next/server";
import { readExtAuthTxFromRequest, redirect303 } from "../http";
import { advanceOnboarding } from "../services/onboardingService";
import { hasAdminAccess, type WebSessionContext } from "../services/types";
import { ADMIN_HOME, MEMBER_HOME } from "../portalPaths";

/** Destination once onboarding is fully complete. */
export function completedOnboardingRedirect(req: NextRequest, session: WebSessionContext) {
    if (readExtAuthTxFromRequest(req)) return redirect303("/quickdb/extension/callback");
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
