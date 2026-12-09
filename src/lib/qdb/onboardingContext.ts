import { redirect } from "next/navigation";
import { getPortalExtAuthTxId, getPortalPolicy, requirePortalSession } from "./portalAuth";
import { getRequiredOnboardingStep, type OnboardingStepName } from "./services/onboardingService";
import { onboardingStepsFor } from "./services/platformPolicyService";
import { hasAdminAccess } from "./services/types";
import { ADMIN_HOME, MEMBER_HOME } from "./portalPaths";

/**
 * Shared guard for onboarding pages: sends the user to the step they actually
 * need (or out of onboarding) and returns stepper labels for the current one.
 */
export async function loadOnboardingStep(step: OnboardingStepName) {
    const [session, policy, extAuthTxId] = await Promise.all([
        requirePortalSession(),
        getPortalPolicy(),
        getPortalExtAuthTxId(),
    ]);

    const pending = getRequiredOnboardingStep(session.user, policy);
    if (!pending) {
        if (extAuthTxId) redirect("/quickdb/extension/callback");
        redirect(hasAdminAccess(session.user) ? ADMIN_HOME : MEMBER_HOME);
    }
    // Earlier steps are revisitable; later ones are not reachable before their turn.
    const order: OnboardingStepName[] = ["step-1", "step-2", "step-3"];
    if (order.indexOf(step) > order.indexOf(pending)) {
        redirect(`/quickdb/onboarding/${pending}`);
    }

    const steps = onboardingStepsFor(policy, session.user);
    if (step === "step-2" && !policy.requireProfileStep) {
        redirect(`/quickdb/onboarding/${pending}`);
    }
    const index = steps.findIndex(s => s.key === step);
    // A step outside the configured flow (e.g. the plan step after plans were
    // turned off mid-onboarding) shows every configured step as done.
    const current = index === -1 ? steps.length : index;

    return {
        session,
        policy,
        extAuthTxId,
        stepper: { labels: steps.map(s => s.label), current },
        nextLabel: steps[current + 1]?.label ?? null,
    };
}
