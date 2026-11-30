import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import {
    getPortalCsrfToken,
    getPortalExtAuthTxId,
    getPortalSession,
} from "@src/lib/qdb/portalAuth";
import { getRequiredOnboardingStep } from "@src/lib/qdb/services/onboardingService";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
    csrf_failed: "Security token verification failed. Please submit the form again.",
    invalid_email: "Please enter a valid email address.",
    rate_limited: "Too many magic link requests. Please wait a minute before trying again.",
    account_suspended: "Your account has been suspended. Contact an administrator.",
    account_deactivated: "Your account has been deactivated.",
    session_required: "Please sign in to continue.",
    oauth_unavailable: "OAuth provider is not configured.",
    oauth_state_invalid: "OAuth session expired or invalid. Please try again.",
    oauth_failed: "Unable to verify your OAuth account. Ensure your email is verified.",
};

export default async function QuickDbLoginPage({
    searchParams,
}: {
    searchParams: Promise<{ error?: string; logged_out?: string; ok?: string }>;
}) {
    const params = await searchParams;
    const session = await getPortalSession();
    const extAuthTxId = await getPortalExtAuthTxId();

    if (session && session.user.isActive) {
        const pendingStep = getRequiredOnboardingStep(session.user);
        if (pendingStep) {
            redirect(`/quickdb/onboarding/${pendingStep}`);
        }
        if (extAuthTxId) {
            redirect("/quickdb/extension/callback");
        }
        redirect("/quickdb/dashboard");
    }

    const csrfToken = await getPortalCsrfToken(null);
    const errorMsg = params.error ? ERROR_MESSAGES[params.error] || "Authentication error." : null;
    const okMsg =
        params.logged_out === "1"
            ? "You have been signed out cleanly."
            : params.ok === "logged_out_all"
              ? "All web and extension sessions have been signed out."
              : null;

    return (
        <AuthCard
            title="Sign in or Create Account"
            subtitle="Choose your preferred sign-in method. No password is ever required."
            vscodeActive={Boolean(extAuthTxId)}
            errorMessage={errorMsg}
            okMessage={okMsg}
        >
            <div className="qdb-form-stack">
                <a href="/api/quickdb/auth/google" className="qdb-btn qdb-btn-secondary qdb-btn-full">
                    Continue with Google
                </a>
                <a href="/api/quickdb/auth/github" className="qdb-btn qdb-btn-secondary qdb-btn-full">
                    Continue with GitHub
                </a>
            </div>

            <div className="qdb-divider">OR</div>

            <form method="post" action="/api/quickdb/auth/email/request" className="qdb-form-stack">
                <input type="hidden" name="csrf_token" value={csrfToken} />
                <div>
                    <label htmlFor="email" className="qdb-label">
                        Email address
                    </label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="qdb-input"
                    />
                    <p className="qdb-muted mt-1.5">
                        No password required — we email a single-use Magic Login Link.
                    </p>
                </div>
                <button type="submit" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Continue with Email
                </button>
            </form>
        </AuthCard>
    );
}
