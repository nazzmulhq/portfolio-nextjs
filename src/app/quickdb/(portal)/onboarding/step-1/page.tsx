import type { Metadata } from "next";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, Field } from "@src/components/quickdb-portal/ui";
import { PRIVACY_PAGE, TERMS_PAGE } from "@src/lib/qdb/legal";
import { loadOnboardingStep } from "@src/lib/qdb/onboardingContext";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingStep1Page({ searchParams }: PageProps<"/quickdb/onboarding/step-1">) {
    const params = await searchParams;
    const { session, extAuthTxId, stepper, nextLabel } = await loadOnboardingStep("step-1");

    return (
        <AuthCard
            title="Welcome to QuickDB"
            subtitle="Tell us what to call you and accept the terms to set up your account."
            steps={stepper}
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={firstParam(params.error) ?? null}
        >
            <form method="post" action="/api/quickdb/onboarding/step-1" className="qdb-form">
                <CsrfInput token={session.csrfToken} />
                <Field label="Full name" htmlFor="full_name">
                    <input
                        id="full_name"
                        name="full_name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        autoComplete="name"
                        defaultValue={session.user.name || ""}
                        placeholder="Jane Doe"
                        className="qdb-input"
                    />
                </Field>

                <label className="qdb-check">
                    <input
                        type="checkbox"
                        name="terms_accepted"
                        value="true"
                        required
                        defaultChecked={Boolean(session.user.termsAcceptedAt)}
                    />
                    <span>
                        I agree to the QuickDB{" "}
                        {/* New tab, so the name typed above isn't lost. */}
                        <a href={TERMS_PAGE} target="_blank" rel="noopener" className="qdb-link">
                            Terms of Service
                        </a>{" "}
                        and{" "}
                        <a href={PRIVACY_PAGE} target="_blank" rel="noopener" className="qdb-link">
                            Privacy Policy
                        </a>
                        .
                    </span>
                </label>

                <SubmitButton block pendingLabel="Saving">
                    {nextLabel ? "Continue" : "Finish setup"}
                </SubmitButton>
            </form>
        </AuthCard>
    );
}
