import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export default async function OnboardingStep1Page({
    searchParams,
}: {
    searchParams: Promise<{ error?: string }>;
}) {
    const params = await searchParams;
    const session = await requirePortalSession();
    const extAuthTxId = await getPortalExtAuthTxId();

    if (session.user.onboardingCompleted) {
        redirect(extAuthTxId ? "/quickdb/extension/callback" : "/quickdb/dashboard");
    }

    return (
        <AuthCard
            title="Welcome to QuickDB"
            subtitle="Step 1: Confirm your full name and accept our Terms & Conditions to continue."
            step={1}
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={params.error || null}
        >
            <form method="post" action="/api/quickdb/onboarding/step-1" className="qdb-form-stack">
                <input type="hidden" name="csrf_token" value={session.csrfToken} />

                <div>
                    <label htmlFor="full_name" className="qdb-label">
                        Full Name
                    </label>
                    <input
                        id="full_name"
                        name="full_name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        defaultValue={session.user.name || ""}
                        placeholder="Jane Doe"
                        className="qdb-input"
                    />
                </div>

                <label className="qdb-checkbox-row">
                    <input
                        type="checkbox"
                        name="terms_accepted"
                        value="true"
                        required
                        defaultChecked={Boolean(session.user.termsAcceptedAt)}
                        className="mt-1"
                    />
                    <span>
                        I agree to the <strong>QuickDB Terms &amp; Conditions</strong> and{" "}
                        <strong>Privacy Policy</strong> (v1.0).
                    </span>
                </label>

                <button type="submit" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Next: Role &amp; Profile
                </button>
            </form>
        </AuthCard>
    );
}
