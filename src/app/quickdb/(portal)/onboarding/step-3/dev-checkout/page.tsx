import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getQdbConfig } from "@src/lib/qdb/config";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";
import { kvGet } from "@src/lib/qdb/redis";

export const dynamic = "force-dynamic";

export default async function DevCheckoutPage({
    searchParams,
}: {
    searchParams: Promise<{ session_id?: string; cancel_url?: string }>;
}) {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        redirect("/quickdb/onboarding/step-3?error=dev_checkout_disabled");
    }

    const params = await searchParams;
    const session = await requirePortalSession();
    const extAuthTxId = await getPortalExtAuthTxId();
    const sessionId = params.session_id || "";
    const cancelUrl = params.cancel_url || "/quickdb/onboarding/step-3?canceled=1";

    const raw = sessionId ? await kvGet(`dev_checkout:${sessionId}`) : null;
    if (!raw) {
        redirect("/quickdb/onboarding/step-3?error=checkout_expired");
    }
    const rec = JSON.parse(raw) as { planCode: string; amountCents: number; currency: string };

    return (
        <AuthCard
            title="Test Stripe Checkout Confirmation"
            subtitle="Stripe secret key is unset in .env — confirm simulated test payment below to complete onboarding."
            step={3}
            vscodeActive={Boolean(extAuthTxId)}
        >
            <div className="qdb-card mb-4">
                <div className="text-sm text-slate-300">
                    Plan: <strong className="uppercase">{rec.planCode}</strong>
                </div>
                <div className="text-xl font-bold text-emerald-400 mt-1">
                    ${(rec.amountCents / 100).toFixed(2)} {rec.currency.toUpperCase()} / month
                </div>
            </div>

            <form
                method="post"
                action="/api/quickdb/onboarding/step-3/dev-confirm"
                className="qdb-form-stack"
            >
                <input type="hidden" name="csrf_token" value={session.csrfToken} />
                <input type="hidden" name="session_id" value={sessionId} />
                <button type="submit" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Confirm Test Payment &amp; Activate
                </button>
                <a href={cancelUrl} className="qdb-btn qdb-btn-secondary qdb-btn-full">
                    Cancel &amp; Choose Another Plan
                </a>
            </form>
        </AuthCard>
    );
}
