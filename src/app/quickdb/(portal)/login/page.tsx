import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { GitHubMark, GoogleMark, Icon } from "@src/components/quickdb-portal/icons";
import { CsrfInput, Field } from "@src/components/quickdb-portal/ui";
import {
    getPortalCsrfToken,
    getPortalExtAuthTxId,
    getPortalPolicy,
    getPortalSession,
    resolvePostLoginPath,
} from "@src/lib/qdb/portalAuth";
import { QDB_PLAN_PICK_COOKIE_NAME, readPlanPick } from "@src/lib/qdb/planPick";
import { PUBLIC_PLANS } from "@src/lib/qdb/portalPaths";
import { findActivePlan } from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign in" };

export default async function QuickDbLoginPage({ searchParams }: PageProps<"/quickdb/login">) {
    const params = await searchParams;
    const [session, extAuthTxId, policy] = await Promise.all([
        getPortalSession(),
        getPortalExtAuthTxId(),
        getPortalPolicy(),
    ]);

    if (session && session.user.isActive) {
        redirect(resolvePostLoginPath({ session, policy, extAuthTxId }));
    }

    const csrfToken = await getPortalCsrfToken(null);
    const error = firstParam(params.error);
    const ok =
        firstParam(params.logged_out) === "1"
            ? "You're signed out."
            : firstParam(params.ok) === "logged_out_all"
              ? "logged_out_all"
              : null;
    const methods = policy.loginMethods;
    const anyOAuth = methods.google || methods.github;
    const plansVisible = plansVisibleToMembers(policy);
    // A plan picked on the public plans page: checkout opens right after sign-in.
    const pickCode = plansVisible ? readPlanPick((await cookies()).get(QDB_PLAN_PICK_COOKIE_NAME)?.value) : null;
    const picked = pickCode ? await findActivePlan(pickCode) : null;

    const notices = (
        <>
            {picked && picked.isPublic && (
                <div className="qdb-alert qdb-alert-info">
                    <Icon name="card" />
                    <span>
                        Sign in or create your account to continue with the {picked.name} plan. Its checkout opens right
                        after.
                    </span>
                </div>
            )}
            {policy.maintenanceMode && (
                <div className="qdb-alert qdb-alert-warn">
                    <Icon name="alert" />
                    <span>
                        {policy.maintenanceMessage ||
                            "QuickDB is undergoing maintenance. You can sign in, but the workspace opens once maintenance ends."}
                    </span>
                </div>
            )}
            {policy.announcement && (
                <div className="qdb-alert qdb-alert-info">
                    <Icon name="info" />
                    <span>{policy.announcement}</span>
                </div>
            )}
            {!policy.allowSignups && (
                <p className="qdb-hint">New sign-ups are closed. Existing accounts can still sign in.</p>
            )}
            {policy.allowSignups && policy.allowedEmailDomains.length > 0 && (
                <p className="qdb-hint">
                    New accounts need an address at {policy.allowedEmailDomains.map(d => `@${d}`).join(", ")}.
                </p>
            )}
        </>
    );

    return (
        <AuthCard
            layout="split"
            title="Sign in to QuickDB"
            subtitle="New here? The same step creates your account. No password needed."
            vscodeActive={Boolean(extAuthTxId)}
            notice={notices}
            errorMessage={error ?? null}
            okMessage={ok}
        >
            {anyOAuth && (
                <div className="qdb-provider-list">
                    {methods.google && (
                        <a href="/api/quickdb/auth/google" className="qdb-btn qdb-btn-secondary qdb-btn-block qdb-provider">
                            <GoogleMark />
                            Continue with Google
                        </a>
                    )}
                    {methods.github && (
                        <a href="/api/quickdb/auth/github" className="qdb-btn qdb-btn-secondary qdb-btn-block qdb-provider">
                            <GitHubMark />
                            Continue with GitHub
                        </a>
                    )}
                </div>
            )}

            {anyOAuth && methods.email && <div className="qdb-divider">or use your email</div>}

            {methods.email && (
                <form method="post" action="/api/quickdb/auth/email/request" className="qdb-form">
                    <CsrfInput token={csrfToken} />
                    {/* Hidden honeypot field: real humans never see or fill it; form-filling bots do. */}
                    <div className="qdb-hp" aria-hidden="true">
                        <label htmlFor="company_website">Company website</label>
                        <input
                            id="company_website"
                            name="company_website"
                            type="text"
                            tabIndex={-1}
                            autoComplete="off"
                            defaultValue=""
                        />
                    </div>
                    <Field label="Email address" htmlFor="email" hint="We'll email you a one-time sign-in link.">
                        <input
                            id="email"
                            name="email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="you@company.com"
                            className="qdb-input"
                        />
                    </Field>
                    <SubmitButton block pendingLabel="Sending link">
                        Email me a sign-in link
                    </SubmitButton>
                </form>
            )}

            {plansVisible && !picked && (
                <p className="qdb-hint">
                    Comparing plans? <Link href={PUBLIC_PLANS} className="qdb-link">See QuickDB plans</Link>.
                </p>
            )}
        </AuthCard>
    );
}
