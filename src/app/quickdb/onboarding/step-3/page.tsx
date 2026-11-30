import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export default async function OnboardingStep3Page({
    searchParams,
}: {
    searchParams: Promise<{ error?: string; canceled?: string }>;
}) {
    const params = await searchParams;
    const session = await requirePortalSession();
    const extAuthTxId = await getPortalExtAuthTxId();

    if (session.user.onboardingCompleted) {
        redirect(extAuthTxId ? "/quickdb/extension/callback" : "/quickdb/dashboard");
    }
    if (!session.user.termsAcceptedAt || !session.user.name) {
        redirect("/quickdb/onboarding/step-1");
    }
    if (!session.user.designation) {
        redirect("/quickdb/onboarding/step-2");
    }

    const plans = await listActivePlans();
    const errorMsg = params.error
        ? `Unable to process subscription (${params.error}).`
        : params.canceled === "1"
          ? "Stripe Checkout was canceled. Choose a plan below to finish onboarding."
          : null;

    return (
        <AuthCard
            title="Subscribe to a Plan"
            subtitle="Step 3: Select your QuickDB plan to unlock your workspace and extension access."
            step={3}
            wide
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={errorMsg}
        >
            <div className="qdb-grid-3">
                {plans.map(plan => {
                    const priceText =
                        plan.priceCents === 0
                            ? "$0 / mo"
                            : `$${(plan.priceCents / 100).toFixed(0)} / ${plan.billingInterval}`;

                    return (
                        <div key={plan.id} className="qdb-card flex flex-col justify-between gap-4">
                            <div>
                                <div className="flex items-center justify-between">
                                    <h2 className="qdb-h2 mb-0">{plan.name}</h2>
                                    <span className="qdb-badge qdb-badge-green">{priceText}</span>
                                </div>
                                <p className="qdb-muted mt-2">{plan.description}</p>
                                <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                                    <li>Device limit: {plan.deviceLimit}</li>
                                    <li>Cloud storage: {plan.storageLimitMb} MB</li>
                                    <li>
                                        AI quota:{" "}
                                        {plan.code === "free"
                                            ? "10 / day"
                                            : plan.code === "pro"
                                              ? "100 / day"
                                              : "1,000 / day"}
                                    </li>
                                </ul>
                            </div>

                            <form method="post" action="/api/quickdb/onboarding/step-3">
                                <input type="hidden" name="csrf_token" value={session.csrfToken} />
                                <input type="hidden" name="plan_code" value={plan.code} />
                                <button
                                    type="submit"
                                    className={
                                        plan.code === "pro"
                                            ? "qdb-btn qdb-btn-primary qdb-btn-full"
                                            : "qdb-btn qdb-btn-secondary qdb-btn-full"
                                    }
                                >
                                    {plan.priceCents === 0
                                        ? "Start with Free Plan"
                                        : `Subscribe to ${plan.name}`}
                                </button>
                            </form>
                        </div>
                    );
                })}
            </div>
        </AuthCard>
    );
}
