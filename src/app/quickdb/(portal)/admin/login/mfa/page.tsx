import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import CopyButton from "@src/components/quickdb-portal/client/CopyButton";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, Field } from "@src/components/quickdb-portal/ui";
import { buildOtpAuthUri } from "@src/lib/qdb/crypto";
import { getPortalPolicy, getPortalSession } from "@src/lib/qdb/portalAuth";
import { isAdminMfaRequired } from "@src/lib/qdb/services/platformPolicyService";
import {
    getPendingMfaEnrollmentSecret,
    takeRecoveryCodesForDisplay,
} from "@src/lib/qdb/services/settingsService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";
import { ADMIN_OVERVIEW } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin verification" };

const ACTION = "/api/quickdb/admin/login/mfa";

export default async function AdminMfaPage({ searchParams }: PageProps<"/quickdb/admin/login/mfa">) {
    const params = await searchParams;
    const [session, policy] = await Promise.all([getPortalSession(), getPortalPolicy()]);
    if (!session || !session.user.isActive) redirect("/quickdb/admin/login");
    if (!hasAdminAccess(session.user)) redirect("/quickdb/admin/login?error=not_admin");

    const error = firstParam(params.error) ?? null;
    const { user } = session;

    if (firstParam(params.codes) === "1") {
        const codes = await takeRecoveryCodesForDisplay(user.id);
        if (codes && codes.length > 0) {
            return (
                <AuthCard
                    variant="admin"
                    title="Save your recovery codes"
                    subtitle="Each code signs you in once if you lose your authenticator. This is the only time they're shown."
                    okMessage="mfa_enabled"
                >
                    <ul className="qdb-codes" aria-label="Recovery codes">
                        {codes.map(code => (
                            <li key={code}>{code}</li>
                        ))}
                    </ul>
                    <div className="qdb-btn-row">
                        <CopyButton text={codes.join("\n")} label="Copy all codes" />
                        <Link href={ADMIN_OVERVIEW} className="qdb-btn qdb-btn-primary">
                            I've saved them, open the console
                        </Link>
                    </div>
                </AuthCard>
            );
        }
        redirect(ADMIN_OVERVIEW);
    }

    if (session.mfaVerifiedAt) redirect(ADMIN_OVERVIEW);

    if (user.mfaEnabled) {
        return (
            <AuthCard
                variant="admin"
                title="Enter your verification code"
                subtitle={`Open your authenticator app for ${user.email}, or use one of your recovery codes.`}
                errorMessage={error}
            >
                <form method="post" action={ACTION} className="qdb-form">
                    <CsrfInput token={session.csrfToken} />
                    <input type="hidden" name="action" value="verify" />
                    <Field label="6-digit code or recovery code" htmlFor="totp_code">
                        <input
                            id="totp_code"
                            name="totp_code"
                            required
                            autoFocus
                            autoComplete="one-time-code"
                            inputMode="text"
                            placeholder="123456"
                            className="qdb-input qdb-data"
                        />
                    </Field>
                    <SubmitButton block pendingLabel="Verifying">
                        Verify and continue
                    </SubmitButton>
                </form>
                <SignOutLink csrfToken={session.csrfToken} />
            </AuthCard>
        );
    }

    if (!isAdminMfaRequired(policy, user)) redirect(ADMIN_OVERVIEW);

    const pendingSecret =
        firstParam(params.setup) === "1" ? await getPendingMfaEnrollmentSecret(user.id) : null;

    if (!pendingSecret) {
        return (
            <AuthCard
                variant="admin"
                title="Set up two-factor authentication"
                subtitle="The admin console requires an authenticator app (Google Authenticator, 1Password, Authy and similar) for every administrator."
                errorMessage={error}
            >
                <form method="post" action={ACTION} className="qdb-form">
                    <CsrfInput token={session.csrfToken} />
                    <input type="hidden" name="action" value="start" />
                    <SubmitButton block pendingLabel="Generating key">
                        Generate my setup key
                    </SubmitButton>
                </form>
                <SignOutLink csrfToken={session.csrfToken} />
            </AuthCard>
        );
    }

    const otpUri = buildOtpAuthUri(user.email, pendingSecret, "QuickDB");
    return (
        <AuthCard
            variant="admin"
            title="Add QuickDB to your authenticator"
            subtitle="In your app, choose “Enter a setup key”, paste the key below, then type the 6-digit code it shows. The key expires in 10 minutes."
            errorMessage={error}
        >
            <div className="qdb-field">
                <span className="qdb-label">Setup key</span>
                <div className="qdb-code-block">{pendingSecret}</div>
                <div className="qdb-btn-row">
                    <CopyButton text={pendingSecret} label="Copy key" />
                    <CopyButton text={otpUri} label="Copy otpauth link" />
                </div>
            </div>
            <form method="post" action={ACTION} className="qdb-form">
                <CsrfInput token={session.csrfToken} />
                <input type="hidden" name="action" value="enable" />
                <Field label="Code from your app" htmlFor="totp_code">
                    <input
                        id="totp_code"
                        name="totp_code"
                        required
                        pattern="[0-9]{6}"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        className="qdb-input qdb-data"
                    />
                </Field>
                <SubmitButton block pendingLabel="Turning on 2FA">
                    Turn on two-factor
                </SubmitButton>
            </form>
        </AuthCard>
    );
}

function SignOutLink({ csrfToken }: { csrfToken: string }) {
    return (
        <form method="post" action="/api/quickdb/web/logout" className="qdb-inline-form">
            <CsrfInput token={csrfToken} />
            <input type="hidden" name="return_to" value="admin" />
            <SubmitButton variant="ghost" size="sm" pendingLabel="Signing out">
                Use a different account
            </SubmitButton>
        </form>
    );
}
