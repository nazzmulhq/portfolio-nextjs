import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";
import { verifyAndFulfillCheckoutSession } from "@src/lib/qdb/services/stripeService";
import { MEMBER_HOME } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export default async function OnboardingStep3CompletePage({
    searchParams,
}: PageProps<"/quickdb/onboarding/step-3/complete">) {
    const params = await searchParams;
    const session = await requirePortalSession();
    const extAuthTxIdCookie = await getPortalExtAuthTxId();

    const checkoutSessionId = (firstParam(params.session_id) || "").trim();
    if (!checkoutSessionId) {
        redirect("/quickdb/onboarding/step-3?error=missing_session_id");
    }

    const result = await verifyAndFulfillCheckoutSession({
        sessionId: checkoutSessionId,
        currentUserId: session.user.id,
    });

    if (!result.ok) {
        return (
            <AuthCard
                title="We couldn't confirm that payment"
                subtitle="Your card may not have been charged. If it was, the plan activates as soon as the payment is confirmed."
                errorMessage={result.message}
            >
                <Link
                    href={session.user.onboardingCompleted ? "/quickdb/settings/billing" : "/quickdb/onboarding/step-3"}
                    className="qdb-btn qdb-btn-primary qdb-btn-block"
                >
                    {session.user.onboardingCompleted ? "Back to billing" : "Back to plans"}
                </Link>
            </AuthCard>
        );
    }

    const effectiveTxId = extAuthTxIdCookie || result.extAuthTxId;
    if (effectiveTxId) {
        redirect(`/quickdb/extension/callback?tx_id=${encodeURIComponent(effectiveTxId)}`);
    }

    redirect(session.user.onboardingCompleted ? "/quickdb/settings/billing?ok=plan_switched" : `${MEMBER_HOME}?ok=welcome`);
}
