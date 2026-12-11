import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import PlanCompare from "@src/components/quickdb-portal/PlanCompare";
import { IntervalSwitch, PlanFacts, plansForInterval } from "@src/components/quickdb-portal/PlanPageParts";
import { withQuery } from "@src/components/quickdb-portal/ui";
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

    /** A plan's button, at the top and bottom of the comparison. */
    const action = (plan: PlanWithFeatures) => {
        const cls = "qdb-btn qdb-btn-block qdb-btn-sm";
        if (currentCode === plan.code) {
            return (
                <span className={`${cls} qdb-btn-muted`} aria-disabled="true">
                    Current plan
                </span>
            );
        }
        if (!planOnSale(plan)) {
            return (
                <span className={`${cls} qdb-btn-muted`} aria-disabled="true">
                    Not on sale yet
                </span>
            );
        }
        return (
            // A plain link, not <Link>: prefetching would run the route handler.
            <a
                href={withQuery(CHOOSE_PLAN, { plan: plan.code })}
                className={`${cls} ${plan.badgeLabel ? "qdb-btn-primary" : "qdb-btn-secondary"}`}
            >
                {plan.priceCents === 0 ? `Start with ${plan.name}` : `Buy ${plan.name}`}
            </a>
        );
    };

    return (
        <AuthCard
            layout="wide"
            title="QuickDB plans"
            subtitle="Every plan works in the QuickDB extension for VS Code and the desktop app. Compare them below, pick one, then sign in (or create your account) and pay on the next page."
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
                    <PlanCompare
                        plans={shownPlans}
                        customFeatures={customFeatures}
                        refundDays={REFUND_DAYS}
                        currentCode={currentCode}
                        action={action}
                    />
                    <PlanFacts paddle={paddle} />
                </>
            )}
        </AuthCard>
    );
}
