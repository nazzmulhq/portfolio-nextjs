import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, Field } from "@src/components/quickdb-portal/ui";
import { loadOnboardingStep } from "@src/lib/qdb/onboardingContext";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "About you" };

export default async function OnboardingStep2Page({ searchParams }: PageProps<"/quickdb/onboarding/step-2">) {
    const params = await searchParams;
    const { session, extAuthTxId, stepper, nextLabel } = await loadOnboardingStep("step-2");
    const meta = session.user.onboardingMeta;

    return (
        <AuthCard
            title="About your work"
            subtitle="Your designation and company appear on your account and in QuickDB. You can change them later in your profile."
            steps={stepper}
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={firstParam(params.error) ?? null}
        >
            <form method="post" action="/api/quickdb/onboarding/step-2" className="qdb-form">
                <CsrfInput token={session.csrfToken} />
                <Field label="Designation" htmlFor="designation">
                    <input
                        id="designation"
                        name="designation"
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="organization-title"
                        defaultValue={session.user.designation || ""}
                        placeholder="Backend engineer, data analyst, student"
                        className="qdb-input"
                    />
                </Field>
                <Field label="Company name" htmlFor="organization" hint="Write “Independent” if you work for yourself.">
                    <input
                        id="organization"
                        name="organization"
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="organization"
                        defaultValue={meta.organization || ""}
                        className="qdb-input"
                    />
                </Field>
                <Field label="Team size" htmlFor="team_size">
                    <select id="team_size" name="team_size" defaultValue={meta.team_size || "solo"} className="qdb-select">
                        <option value="solo">Just me</option>
                        <option value="2-10">2 to 10 people</option>
                        <option value="11-50">11 to 50 people</option>
                        <option value="51-200">51 to 200 people</option>
                        <option value="200+">More than 200</option>
                    </select>
                </Field>
                <Field label="Main use" htmlFor="primary_use_case">
                    <input
                        id="primary_use_case"
                        name="primary_use_case"
                        type="text"
                        defaultValue={meta.primary_use_case || "Database and SQL workflow"}
                        placeholder="Schema reviews, AI-written SQL, reporting"
                        className="qdb-input"
                    />
                </Field>
                <div className="qdb-btn-row">
                    <Link href="/quickdb/onboarding/step-1" className="qdb-btn qdb-btn-secondary">
                        Back
                    </Link>
                    <SubmitButton pendingLabel="Saving">{nextLabel ? "Continue" : "Finish setup"}</SubmitButton>
                </div>
            </form>
        </AuthCard>
    );
}
