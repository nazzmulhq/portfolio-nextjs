import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { onboardingStep1Schema } from "@src/lib/qdb/sanitize";
import { redirectToNextOnboardingStep } from "@src/lib/qdb/routers/onboardingRedirect";
import { saveOnboardingStep1 } from "@src/lib/qdb/services/onboardingService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/onboarding/step-1" },
        async ({ session, form, ipAddress }) => {
            const parsed = onboardingStep1Schema.safeParse({
                full_name: form.full_name,
                terms_accepted: form.terms_accepted === "on" || form.terms_accepted === "true",
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                const msg = encodeURIComponent(
                    parsed.error.issues[0]?.message || "Please accept Terms & Conditions and enter your full name.",
                );
                return redirect303(`/quickdb/onboarding/step-1?error=${msg}`);
            }

            await saveOnboardingStep1({
                userId: session.user.id,
                fullName: parsed.data.full_name,
                termsAccepted: parsed.data.terms_accepted,
            });

            return redirectToNextOnboardingStep({ req, session, ipAddress });
        },
    );
}
