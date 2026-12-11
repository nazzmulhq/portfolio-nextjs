import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { designationFromForm } from "@src/lib/qdb/designations";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { onboardingStep2Schema } from "@src/lib/qdb/sanitize";
import { redirectToNextOnboardingStep } from "@src/lib/qdb/routers/onboardingRedirect";
import { saveOnboardingStep2 } from "@src/lib/qdb/services/onboardingService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/onboarding/step-2" },
        async ({ session, form, ipAddress }) => {
            const parsed = onboardingStep2Schema.safeParse({
                designation: designationFromForm(form),
                team_size: form.team_size || "solo",
                primary_use_case: form.primary_use_case || "Database & SQL workflow",
                organization: form.organization ?? "",
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                const msg = encodeURIComponent(
                    parsed.error.issues[0]?.message || "Please enter your designation and company name.",
                );
                return redirect303(`/quickdb/onboarding/step-2?error=${msg}`);
            }

            const result = await saveOnboardingStep2({
                userId: session.user.id,
                designation: parsed.data.designation,
                teamSize: parsed.data.team_size,
                primaryUseCase: parsed.data.primary_use_case,
                organization: parsed.data.organization,
            });

            if (!result.ok) {
                return redirect303(result.redirectTo);
            }
            return redirectToNextOnboardingStep({ req, session, ipAddress });
        },
    );
}
