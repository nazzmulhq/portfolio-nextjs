import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatMoney } from "@src/components/quickdb-portal/format";
import PlanCompare from "@src/components/quickdb-portal/PlanCompare";
import { IntervalSwitch, PlanFacts, plansForInterval } from "@src/components/quickdb-portal/PlanPageParts";
import { PickBar } from "@src/components/quickdb-portal/PlanPicker";
import { getPortalPolicy, getPortalSession } from "@src/lib/qdb/portalAuth";
import { CHOOSE_PLAN, MEMBER_HOME, PROFILE_PAGE, PUBLIC_PLANS } from "@src/lib/qdb/portalPaths";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import { getUserEffectivePlanLimits, listPublicPlans } from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import { REFUND_DAYS } from "@src/lib/qdb/legal";
import { billingProvider, planOnSale } from "@src/lib/qdb/services/stripeService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

/**
 * The portal is noindex; this page is meant to be found, so search engines
 * may index it while plans are on sale.
 */
export async function generateMetadata(): Promise<Metadata> {
    const visible = plansVisibleToMembers(await getPortalPolicy());
    return {
        title: "QuickDB plans",
        description:
            "Compare QuickDB plans for VS Code and the desktop app side by side: every tool and action in each plan. Pick one, sign in and pay online.",
        alternates: { canonical: PUBLIC_PLANS },
        robots: visible ? { index: true, follow: true } : { index: false, follow: false },
    };
}

/**
 * The public plans page: anyone, signed in or not, can compare the plans here
 * while the admin's plan mode shows plans ("Default plan" or "Plan required";
 * "Login only" hides them). A plan's button goes through `billing/choose`,
 * which signs the visitor in first and then opens Plan & billing with that
 * plan's checkout open.
 */
export default async function PublicPlansPage({ searchParams }: PageProps<"/quickdb/billing">) {
    const params = await searchParams;
    const [policy, session] = await Promise.all([getPortalPolicy(), getPortalSession()]);
    const member = session && session.user.isActive ? session.user : null;

    if (!plansVisibleToMembers(policy)) {
        return (
            <AuthCard
                title="QuickDB plans"
                subtitle="Plans aren't on sale right now: your QuickDB administrator gives every account its plan."
            >
                <Link href={member ? PROFILE_PAGE : "/quickdb/login"} className="qdb-btn qdb-btn-primary qdb-btn-block">
                    {member ? "Go to your account" : "Sign in"}
                </Link>
            </AuthCard>
        );
    }

    const [plans, customFeatures, current] = await Promise.all([
        listPublicPlans(),
        listCustomFeatures(),
        member ? getUserEffectivePlanLimits(member.id) : Promise.resolve(null),
    ]);
    const running = current !== null && (current.status === "active" || current.status === "trialing");
    const currentCode = running ? current.planCode : null;
    const paddle = billingProvider() === "paddle";

    const { shown: shownPlans, hasBoth, interval } = plansForInterval(plans, firstParam(params.interval));

    // Plans are chosen in the table's headers; the bar under it names the
    // choice and its one button opens billing/choose (a GET that buys nothing).
    const unavailable = (plan: PlanWithFeatures) =>
        currentCode === plan.code ? "Current plan" : planOnSale(plan) ? null : "Not on sale yet";
    const choosable = shownPlans.filter(p => !unavailable(p));
    const defaultCode = (choosable.find(p => p.badgeLabel) ?? choosable[0])?.code ?? null;
    const next = member ? "on the next page" : "after you sign in or create your account";
    const summary = (p: PlanWithFeatures) =>
        p.priceCents === 0
            ? `${p.name} is free, with no card needed. You start it ${next}.`
            : `${p.name} is ${formatMoney(p.priceCents, p.currency)} a ${p.billingInterval === "year" ? "year" : "month"}. You pay ${next}${
                  paddle ? ", through Paddle" : ""
              }, with a full refund within ${REFUND_DAYS} days.`;

    return (
        <AuthCard
            layout="wide"
            title="QuickDB plans"
            subtitle="Every plan works in the QuickDB extension for VS Code and the desktop app. Click a plan in the table to choose it, then continue: you sign in (or create your account) and pay on the next page."
            errorMessage={firstParam(params.error) ?? null}
            notice={
                <p className="qdb-hint">
                    {member ? (
                        <>
                            Signed in as {member.email}.{" "}
                            <Link href={MEMBER_HOME} className="qdb-link">
                                Go to Plan &amp; billing
                            </Link>
                        </>
                    ) : (
                        <>
                            Already have an account?{" "}
                            <Link href="/quickdb/login" className="qdb-link">
                                Sign in
                            </Link>
                        </>
                    )}
                </p>
            }
        >
            {hasBoth && <IntervalSwitch basePath={PUBLIC_PLANS} interval={interval} />}
            {plans.length === 0 ? (
                <div className="qdb-alert qdb-alert-warn">
                    <span>No plans are open for sign-up right now. Please check back later.</span>
                </div>
            ) : (
                <>
                    <form method="get" action={CHOOSE_PLAN} className="qdb-pick qdb-pick-page">
                        <PlanCompare
                            plans={shownPlans}
                            customFeatures={customFeatures}
                            refundDays={REFUND_DAYS}
                            currentCode={currentCode}
                            select={{ name: "plan", defaultCode, unavailable }}
                        />
                        {choosable.length > 0 && (
                            <PickBar plans={shownPlans} summary={summary} hint="Click a plan in the table to choose it." />
                        )}
                    </form>
                    <PlanFacts paddle={paddle} />
                </>
            )}
        </AuthCard>
    );
}
