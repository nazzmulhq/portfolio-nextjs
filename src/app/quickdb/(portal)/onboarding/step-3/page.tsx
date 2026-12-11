import type { Metadata } from "next";
import { cookies } from "next/headers";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { Icon } from "@src/components/quickdb-portal/icons";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import PlanCompare from "@src/components/quickdb-portal/PlanCompare";
import { IntervalSwitch, PlanFacts, plansForInterval } from "@src/components/quickdb-portal/PlanPageParts";
import PlanPicker from "@src/components/quickdb-portal/PlanPicker";
import { CsrfInput } from "@src/components/quickdb-portal/ui";
import { loadOnboardingStep } from "@src/lib/qdb/onboardingContext";
import { QDB_PLAN_PICK_COOKIE_NAME, readPlanPick } from "@src/lib/qdb/planPick";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import { listPublicPlans } from "@src/lib/qdb/services/entitlementService";
import { hasRunningPlan } from "@src/lib/qdb/services/onboardingService";
import { isPlanStepRequired } from "@src/lib/qdb/services/platformPolicyService";
import { billingProvider, planOnSale } from "@src/lib/qdb/services/stripeService";
import { REFUND_DAYS } from "@src/lib/qdb/legal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Choose a plan" };

const ACTION = "/api/quickdb/onboarding/step-3";
const STEP_PATH = "/quickdb/onboarding/step-3";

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
    const pickedPlan = plans.find(p => p.code === picked) ?? null;
    // Open on the picked plan's billing interval unless the address asks for another.
    const { shown, hasBoth, interval } = plansForInterval(
        plans,
        firstParam(params.interval),
        pickedPlan?.billingInterval === "year" ? "year" : "month",
    );

    // Open with the picked plan, else the one the admin badged, else the first on sale.
    const onSale = shown.filter(planOnSale);
    const defaultCode =
        onSale.find(p => p.code === picked)?.code ?? onSale.find(p => p.badgeLabel)?.code ?? onSale[0]?.code ?? null;
    const paddle = billingProvider() === "paddle";

    return (
        <AuthCard
            layout="wide"
            title="Choose a plan"
            subtitle={
                pickedPlan
                    ? `You picked ${pickedPlan.name} on the plans page. Continue with it, or choose another plan.`
                    : "Every plan works in VS Code and the QuickDB desktop app. You can change or cancel later from Plan & billing."
            }
            steps={stepper}
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={canceled ? "Checkout was canceled, so nothing was charged. Pick a plan to continue." : error ?? null}
        >
            {plans.length === 0 ? (
                <div className="qdb-alert qdb-alert-warn">
                    <span>No plans are open for sign-up right now. Contact your administrator.</span>
                </div>
            ) : (
                <div className="qdb-pick-page">
                    {hasBoth && <IntervalSwitch basePath={STEP_PATH} interval={interval} />}
                    <PlanPicker
                        plans={shown}
                        customFeatures={customFeatures}
                        defaultCode={defaultCode}
                        csrfToken={session.csrfToken}
                        action={ACTION}
                        refundDays={REFUND_DAYS}
                        paddle={paddle}
                    />
                    <details className="qdb-pick-more">
                        <summary>
                            <Icon name="chevron" />
                            Compare every tool and action
                            <small>Each square above is one tool</small>
                        </summary>
                        <PlanCompare plans={shown} customFeatures={customFeatures} refundDays={REFUND_DAYS} showHeading={false} />
                    </details>
                    <PlanFacts paddle={paddle} />
                </div>
            )}
        </AuthCard>
    );
}
