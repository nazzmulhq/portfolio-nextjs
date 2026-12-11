import type { Metadata } from "next";
import { cookies } from "next/headers";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { Icon } from "@src/components/quickdb-portal/icons";
import PlanCard from "@src/components/quickdb-portal/PlanCard";
import { CsrfInput } from "@src/components/quickdb-portal/ui";
import { loadOnboardingStep } from "@src/lib/qdb/onboardingContext";
import { QDB_PLAN_PICK_COOKIE_NAME, readPlanPick } from "@src/lib/qdb/planPick";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import { listPublicPlans } from "@src/lib/qdb/services/entitlementService";
import { hasRunningPlan } from "@src/lib/qdb/services/onboardingService";
import { isPlanStepRequired } from "@src/lib/qdb/services/platformPolicyService";
import { planOnSale } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Choose a plan" };

const ACTION = "/api/quickdb/onboarding/step-3";

export default async function OnboardingStep3Page({ searchParams }: PageProps<"/quickdb/onboarding/step-3">) {
    const params = await searchParams;
    const { session, policy, extAuthTxId, stepper } = await loadOnboardingStep("step-3");
    const error = firstParam(params.error);
    const canceled = firstParam(params.canceled) === "1";

    // Plans were switched off mid-onboarding, or an admin already granted one.
    if (!isPlanStepRequired(policy, session.user) || (await hasRunningPlan(session.user.id))) {
        return (
            <AuthCard
                title="You're all set"
                subtitle="Your account is ready. Finish setup to open your workspace."
                steps={stepper}
                vscodeActive={Boolean(extAuthTxId)}
                errorMessage={error ?? null}
            >
                <form method="post" action={ACTION} className="qdb-form">
                    <CsrfInput token={session.csrfToken} />
                    <SubmitButton block pendingLabel="Finishing">
                        Finish setup
                    </SubmitButton>
                </form>
            </AuthCard>
        );
    }

    const [plans, customFeatures] = await Promise.all([listPublicPlans(), listCustomFeatures()]);
    // The plan picked on the public plans page before signing in, if any.
    const picked = readPlanPick((await cookies()).get(QDB_PLAN_PICK_COOKIE_NAME)?.value);
    const notOnSale = plans.filter(p => !planOnSale(p));

    return (
        <AuthCard
            layout="wide"
            title="Choose a plan"
            subtitle="Pick the plan that fits how you work. Paid plans can be changed or canceled any time from Billing."
            steps={stepper}
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={canceled ? "Checkout was canceled, so nothing was charged. Pick a plan to continue." : error ?? null}
        >
            {notOnSale.length > 0 && (
                <div className="qdb-alert qdb-alert-warn">
                    <Icon name="alert" />
                    <span>
                        {notOnSale.length === plans.filter(p => p.priceCents > 0).length ? "Paid plans aren't" : "Some paid plans aren't"} on
                        sale online yet. Start with a free plan.
                    </span>
                </div>
            )}
            {plans.length === 0 ? (
                <div className="qdb-alert qdb-alert-warn">
                    <span>No plans are open for sign-up right now. Contact your administrator.</span>
                </div>
            ) : (
                <div className="qdb-plans">
                    {plans.map(plan => (
                        <PlanCard key={plan.id} plan={plan} customFeatures={customFeatures} selected={plan.code === picked}>
                            {!planOnSale(plan) ? (
                                <span className="qdb-btn qdb-btn-muted qdb-btn-block" aria-disabled="true">
                                    Not on sale yet
                                </span>
                            ) : (
                            <form method="post" action={ACTION}>
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="plan_code" value={plan.code} />
                                <SubmitButton
                                    block
                                    variant={plan.code === picked || (!picked && plan.badgeLabel) ? "primary" : "secondary"}
                                    pendingLabel={plan.priceCents === 0 ? "Setting up" : "Opening checkout"}
                                >
                                    {plan.priceCents === 0 ? `Start with ${plan.name}` : `Choose ${plan.name}`}
                                </SubmitButton>
                            </form>
                            )}
                        </PlanCard>
                    ))}
                </div>
            )}
        </AuthCard>
    );
}
