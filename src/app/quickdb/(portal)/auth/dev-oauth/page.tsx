import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, Field } from "@src/components/quickdb-portal/ui";
import { getQdbConfig } from "@src/lib/qdb/config";
import { getPortalCsrfToken, getPortalExtAuthTxId } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Development sign-in" };

export default async function DevOAuthSimulatorPage({ searchParams }: PageProps<"/quickdb/auth/dev-oauth">) {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        redirect("/quickdb/login?error=oauth_unavailable");
    }

    const params = await searchParams;
    const provider = firstParam(params.provider) === "github" ? "github" : "google";
    const providerName = provider === "google" ? "Google" : "GitHub";
    const state = firstParam(params.state) || "";
    const [csrfToken, extAuthTxId] = await Promise.all([getPortalCsrfToken(null), getPortalExtAuthTxId()]);

    return (
        <AuthCard
            title={`Simulated ${providerName} sign-in`}
            subtitle={`${providerName} credentials aren't configured, so development builds sign in with any verified address you enter here.`}
            vscodeActive={Boolean(extAuthTxId)}
        >
            <form method="post" action="/api/quickdb/auth/dev-oauth" className="qdb-form">
                <CsrfInput token={csrfToken} />
                <input type="hidden" name="provider" value={provider} />
                <input type="hidden" name="state" value={state} />
                <Field label="Verified email" htmlFor="dev-email">
                    <input
                        id="dev-email"
                        name="email"
                        type="email"
                        required
                        defaultValue={`dev.${provider}@quickdb.local`}
                        className="qdb-input"
                    />
                </Field>
                <Field label="Display name" htmlFor="dev-name">
                    <input
                        id="dev-name"
                        name="name"
                        type="text"
                        required
                        defaultValue={`QuickDB ${providerName} User`}
                        className="qdb-input"
                    />
                </Field>
                <SubmitButton block pendingLabel="Signing in">
                    Sign in as this account
                </SubmitButton>
            </form>
        </AuthCard>
    );
}
