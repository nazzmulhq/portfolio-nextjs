import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getPortalExtAuthTxId, requirePortalSession } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export default async function OnboardingStep2Page({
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
    if (!session.user.termsAcceptedAt || !session.user.name) {
        redirect("/quickdb/onboarding/step-1");
    }

    return (
        <AuthCard
            title="Tell us about your role"
            subtitle="Step 2: Personalize your workspace presets and team configuration."
            step={2}
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={params.error || null}
        >
            <form method="post" action="/api/quickdb/onboarding/step-2" className="qdb-form-stack">
                <input type="hidden" name="csrf_token" value={session.csrfToken} />

                <div>
                    <label htmlFor="designation" className="qdb-label">
                        Role / Designation
                    </label>
                    <input
                        id="designation"
                        name="designation"
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        defaultValue={session.user.designation || ""}
                        placeholder="e.g. Senior Software Engineer, Tech Lead, Student"
                        className="qdb-input"
                    />
                </div>

                <div>
                    <label htmlFor="team_size" className="qdb-label">
                        Team Size
                    </label>
                    <select
                        id="team_size"
                        name="team_size"
                        defaultValue={session.user.onboardingMeta.team_size || "solo"}
                        className="qdb-select"
                    >
                        <option value="solo">Just me (Solo)</option>
                        <option value="2-10">2 – 10 engineers</option>
                        <option value="11-50">11 – 50 engineers</option>
                        <option value="51-200">51 – 200 engineers</option>
                        <option value="200+">200+ organization</option>
                    </select>
                </div>

                <div>
                    <label htmlFor="primary_use_case" className="qdb-label">
                        Primary Use Case
                    </label>
                    <input
                        id="primary_use_case"
                        name="primary_use_case"
                        type="text"
                        defaultValue={
                            session.user.onboardingMeta.primary_use_case || "Database & SQL workflow"
                        }
                        placeholder="Database inspection, AI SQL generation, schema audits"
                        className="qdb-input"
                    />
                </div>

                <div>
                    <label htmlFor="organization" className="qdb-label">
                        Organization (Optional)
                    </label>
                    <input
                        id="organization"
                        name="organization"
                        type="text"
                        defaultValue={session.user.onboardingMeta.organization || ""}
                        placeholder="Company or team name"
                        className="qdb-input"
                    />
                </div>

                <div className="flex gap-3">
                    <a href="/quickdb/onboarding/step-1" className="qdb-btn qdb-btn-secondary">
                        Back
                    </a>
                    <button type="submit" className="qdb-btn qdb-btn-primary flex-1">
                        Next: Subscribe to a Plan
                    </button>
                </div>
            </form>
        </AuthCard>
    );
}
