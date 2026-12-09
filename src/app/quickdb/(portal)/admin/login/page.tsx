import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { GitHubMark, GoogleMark } from "@src/components/quickdb-portal/icons";
import { CsrfInput, Field } from "@src/components/quickdb-portal/ui";
import { getPortalCsrfToken, getPortalPolicy, getPortalSession } from "@src/lib/qdb/portalAuth";
import { isAdminMfaRequired } from "@src/lib/qdb/services/platformPolicyService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";
import { ADMIN_OVERVIEW, MEMBER_HOME } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin sign-in" };

export default async function AdminLoginPage({ searchParams }: PageProps<"/quickdb/admin/login">) {
    const params = await searchParams;
    const [session, policy] = await Promise.all([getPortalSession(), getPortalPolicy()]);
    const error = firstParam(params.error) ?? null;

    if (session && session.user.isActive && hasAdminAccess(session.user)) {
        redirect(
            isAdminMfaRequired(policy, session.user) && !session.mfaVerifiedAt
                ? "/quickdb/admin/login/mfa"
                : ADMIN_OVERVIEW,
        );
    }

    // Signed in, but as a member account: say so instead of showing a login form
    // that would silently replace their session.
    if (session && session.user.isActive) {
        return (
            <AuthCard
                layout="split"
                variant="admin"
                title="This account isn't an administrator"
                subtitle={`You're signed in as ${session.user.email}. Sign out, then sign in with an administrator account.`}
                errorMessage={error}
            >
                <div className="qdb-btn-row">
                    <form method="post" action="/api/quickdb/web/logout" className="qdb-inline-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="return_to" value="admin" />
                        <SubmitButton pendingLabel="Signing out">Sign out</SubmitButton>
                    </form>
                    <Link href={MEMBER_HOME} className="qdb-btn qdb-btn-secondary">
                        Back to my workspace
                    </Link>
                </div>
            </AuthCard>
        );
    }

    const csrfToken = await getPortalCsrfToken(null);

    return (
        <AuthCard
            layout="split"
            variant="admin"
            title="Admin sign-in"
            subtitle="For administrators and support staff. Accounts without an admin role are turned away before a session is created."
            errorMessage={error}
            okMessage={firstParam(params.logged_out) === "1" ? "You're signed out." : null}
        >
            <form method="post" action="/api/quickdb/auth/email/request" className="qdb-form">
                <CsrfInput token={csrfToken} />
                <input type="hidden" name="intent" value="admin" />
                <Field
                    label="Admin email"
                    htmlFor="admin-email"
                    hint="Links are only sent to accounts that hold an administrator role."
                >
                    <input
                        id="admin-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="admin@company.com"
                        className="qdb-input"
                    />
                </Field>
                <SubmitButton block pendingLabel="Sending link">
                    Email me an admin sign-in link
                </SubmitButton>
            </form>

            <div className="qdb-divider">or verify with a linked account</div>

            <div className="qdb-provider-list">
                <a href="/api/quickdb/auth/google?intent=admin" className="qdb-btn qdb-btn-secondary qdb-btn-block qdb-provider">
                    <GoogleMark />
                    Continue with Google
                </a>
                <a href="/api/quickdb/auth/github?intent=admin" className="qdb-btn qdb-btn-secondary qdb-btn-block qdb-provider">
                    <GitHubMark />
                    Continue with GitHub
                </a>
            </div>

            <p className="qdb-hint">
                {policy.requireAdminMfa
                    ? "Two-factor authentication is required for the console. You'll set it up after signing in if you haven't yet."
                    : "If your account has two-factor authentication, you'll be asked for a code next."}
            </p>
            <p className="qdb-hint">
                Not an administrator? <Link href="/quickdb/login" className="qdb-link">Member sign-in</Link>
            </p>
        </AuthCard>
    );
}
