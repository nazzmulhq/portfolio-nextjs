import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";
import { verifyAndFulfillCheckoutSession } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export default async function OnboardingStep3CompletePage({
    searchParams,
}: {
    searchParams: Promise<{ session_id?: string }>;
}) {
    const params = await searchParams;
    const session = await requirePortalSession();
    const extAuthTxIdCookie = await getPortalExtAuthTxId();

    const checkoutSessionId = (params.session_id || "").trim();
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
                title="Payment Verification Failed"
                subtitle="We could not verify this Stripe Checkout session on the server."
                errorMessage={result.message}
            >
                <Link href="/quickdb/onboarding/step-3" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Return to Plan Selection
                </Link>
            </AuthCard>
        );
    }

    const effectiveTxId = extAuthTxIdCookie || result.extAuthTxId;
    if (effectiveTxId) {
        redirect(`/quickdb/extension/callback?tx_id=${encodeURIComponent(effectiveTxId)}`);
    }

    redirect("/quickdb/dashboard?welcome=1");
}
