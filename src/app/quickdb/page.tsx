import { redirect } from "next/navigation";
import { getPortalSession } from "@src/lib/qdb/portalAuth";
import { getRequiredOnboardingStep } from "@src/lib/qdb/services/onboardingService";

export const dynamic = "force-dynamic";

export default async function QuickDbEntryPage() {
    const session = await getPortalSession();
    if (!session) {
        redirect("/quickdb/login");
    }
    if (!session.user.isActive) {
        redirect("/quickdb/login?error=account_suspended");
    }
    const step = getRequiredOnboardingStep(session.user);
    if (step) {
        redirect(`/quickdb/onboarding/${step}`);
    }
    if (
        session.user.roles.includes("super_admin") ||
        session.user.permissions.includes("admin.access")
    ) {
        redirect("/quickdb/admin");
    }
    redirect("/quickdb/dashboard");
}
