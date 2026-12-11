import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { Icon } from "@src/components/quickdb-portal/icons";
import PlanCard from "@src/components/quickdb-portal/PlanCard";
import { withQuery } from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, getPortalSession } from "@src/lib/qdb/portalAuth";
import { CHOOSE_PLAN, MEMBER_HOME, PROFILE_PAGE, PUBLIC_PLANS } from "@src/lib/qdb/portalPaths";
import { listCustomFeatures } from "@src/lib/qdb/services/customFeatureService";
import { getUserEffectivePlanLimits, listPublicPlans } from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import { paymentsReady } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

/**
 * The portal is noindex; this page is meant to be found, so search engines
 * may index it while plans are on sale.
 */
export async function generateMetadata(): Promise<Metadata> {
    const visible = plansVisibleToMembers(await getPortalPolicy());
    return {
        title: "QuickDB plans",
        description: "Compare QuickDB plans for VS Code and the desktop app, then pick one: sign in and pay by card through Stripe.",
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
    // Without a payment gateway a paid plan can't be bought: say so instead of a button that fails.
    const payments = paymentsReady();

    // Monthly / yearly switch only when both kinds of paid plan exist.
    const intervals = new Set(plans.filter(p => p.priceCents > 0).map(p => p.billingInterval));
    const hasBoth = intervals.has("month") && intervals.has("year");
    const wanted = firstParam(params.interval) === "year" ? "year" : "month";
    const shownPlans = hasBoth ? plans.filter(p => p.priceCents === 0 || p.billingInterval === wanted) : plans;

    return (
        <AuthCard
            layout="wide"
            title="QuickDB plans"
            subtitle="Every plan works in the QuickDB extension for VS Code and the desktop app. Pick one: you sign in (or create your account) and pay on the next page."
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
            {hasBoth && (
                <nav className="qdb-seg qdb-seg-start" aria-label="Billing interval">
                    <Link href={withQuery(PUBLIC_PLANS, { interval: "month" })} aria-current={wanted === "month" ? "true" : undefined} scroll={false}>
                        Monthly
                    </Link>
                    <Link href={withQuery(PUBLIC_PLANS, { interval: "year" })} aria-current={wanted === "year" ? "true" : undefined} scroll={false}>
                        Yearly
                    </Link>
                </nav>
            )}
            {!payments && plans.some(p => p.priceCents > 0) && (
                <div className="qdb-alert qdb-alert-warn">
                    <Icon name="alert" />
                    <span>Paid plans aren&apos;t on sale yet: online payment isn&apos;t set up. Free plans work now.</span>
                </div>
            )}
            {plans.length === 0 ? (
                <div className="qdb-alert qdb-alert-warn">
                    <span>No plans are open for sign-up right now. Please check back later.</span>
                </div>
            ) : (
                <div className="qdb-plans">
                    {shownPlans.map(plan => {
                        const isCurrent = running && current?.planCode === plan.code;
                        return (
                            <PlanCard key={plan.id} plan={plan} customFeatures={customFeatures} current={isCurrent}>
                                {isCurrent ? (
                                    <span className="qdb-btn qdb-btn-muted qdb-btn-block" aria-disabled="true">
                                        Current plan
                                    </span>
                                ) : plan.priceCents > 0 && !payments ? (
                                    <span className="qdb-btn qdb-btn-muted qdb-btn-block" aria-disabled="true">
                                        Not on sale yet
                                    </span>
                                ) : (
                                    // A plain link, not <Link>: prefetching would run the route handler.
                                    <a
                                        href={withQuery(CHOOSE_PLAN, { plan: plan.code })}
                                        className={`qdb-btn qdb-btn-block ${plan.badgeLabel ? "qdb-btn-primary" : "qdb-btn-secondary"}`}
                                    >
                                        {plan.priceCents === 0 ? `Start with ${plan.name}` : `Choose ${plan.name}`}
                                    </a>
                                )}
                            </PlanCard>
                        );
                    })}
                </div>
            )}
            <p className="qdb-hint">
                Paid plans are billed by Stripe: QuickDB never sees your card number. Change or cancel any time from Plan &amp;
                billing.
            </p>
        </AuthCard>
    );
}
