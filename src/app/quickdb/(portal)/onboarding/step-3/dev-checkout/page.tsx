import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatMoney } from "@src/components/quickdb-portal/format";
import { CsrfInput } from "@src/components/quickdb-portal/ui";
import { getQdbConfig } from "@src/lib/qdb/config";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";
import { kvGet } from "@src/lib/qdb/redis";
import { validateSafeRelativeRedirect } from "@src/lib/qdb/security";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Test checkout" };

export default async function DevCheckoutPage({ searchParams }: PageProps<"/quickdb/onboarding/step-3/dev-checkout">) {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        redirect("/quickdb/onboarding/step-3?error=dev_checkout_disabled");
    }

    const params = await searchParams;
    const [session, extAuthTxId] = await Promise.all([requirePortalSession(), getPortalExtAuthTxId()]);
    const sessionId = firstParam(params.session_id) || "";
    const requestedCancel = firstParam(params.cancel_url) || "";
    const cancelPath = requestedCancel.startsWith(cfg.siteUrl)
        ? requestedCancel.slice(cfg.siteUrl.length)
        : requestedCancel;
    const cancelUrl = validateSafeRelativeRedirect(cancelPath, "/quickdb/onboarding/step-3?canceled=1");

    const raw = sessionId ? await kvGet(`dev_checkout:${sessionId}`) : null;
    if (!raw) {
        redirect("/quickdb/onboarding/step-3?error=checkout_expired");
    }
    const rec = JSON.parse(raw) as {
        planCode: string;
        planName?: string;
        amountCents: number;
        currency: string;
        billingInterval?: string;
    };

    return (
        <AuthCard
            title="Test checkout"
            subtitle="Stripe isn't configured in this environment, so this simulated checkout stands in for it. No card is charged."
            vscodeActive={Boolean(extAuthTxId)}
        >
            <dl className="qdb-spec">
                <dt>Plan</dt>
                <dd>{rec.planName ?? rec.planCode}</dd>
                <dt>Amount</dt>
                <dd>
                    {formatMoney(rec.amountCents, rec.currency)} per {rec.billingInterval === "year" ? "year" : "month"}
                </dd>
            </dl>
            <form method="post" action="/api/quickdb/onboarding/step-3/dev-confirm" className="qdb-form">
                <CsrfInput token={session.csrfToken} />
                <input type="hidden" name="session_id" value={sessionId} />
                <SubmitButton block pendingLabel="Activating">
                    Confirm test payment
                </SubmitButton>
                <a href={cancelUrl} className="qdb-btn qdb-btn-secondary qdb-btn-block">
                    Cancel
                </a>
            </form>
        </AuthCard>
    );
}
