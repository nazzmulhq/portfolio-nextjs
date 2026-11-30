import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getQdbConfig } from "@src/lib/qdb/config";
import { getPortalCsrfToken, getPortalExtAuthTxId } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export default async function DevOAuthSimulatorPage({
    searchParams,
}: {
    searchParams: Promise<{ provider?: string; state?: string }>;
}) {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        redirect("/quickdb/login?error=oauth_unavailable");
    }

    const params = await searchParams;
    const provider = params.provider === "github" ? "github" : "google";
    const state = params.state || "";
    const csrfToken = await getPortalCsrfToken(null);
    const extAuthTxId = await getPortalExtAuthTxId();

    return (
        <AuthCard
            title={`Dev ${provider === "google" ? "Google" : "GitHub"} OAuth Consent`}
            subtitle="Development simulator active because provider client secrets are unset in .env."
            vscodeActive={Boolean(extAuthTxId)}
        >
            <form method="post" action="/api/quickdb/auth/dev-oauth" className="qdb-form-stack">
                <input type="hidden" name="csrf_token" value={csrfToken} />
                <input type="hidden" name="provider" value={provider} />
                <input type="hidden" name="state" value={state} />

                <div>
                    <label htmlFor="dev-email" className="qdb-label">
                        Verified OAuth Email
                    </label>
                    <input
                        id="dev-email"
                        name="email"
                        type="email"
                        required
                        defaultValue={`dev.${provider}@quickdb.local`}
                        className="qdb-input"
                    />
                </div>

                <div>
                    <label htmlFor="dev-name" className="qdb-label">
                        OAuth Display Name
                    </label>
                    <input
                        id="dev-name"
                        name="name"
                        type="text"
                        required
                        defaultValue={`QuickDB ${provider === "google" ? "Google" : "GitHub"} User`}
                        className="qdb-input"
                    />
                </div>

                <button type="submit" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Authorize &amp; Continue
                </button>
            </form>
        </AuthCard>
    );
}
