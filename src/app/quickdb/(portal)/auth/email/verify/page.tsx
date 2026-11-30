import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getPortalCsrfToken, getPortalExtAuthTxId } from "@src/lib/qdb/portalAuth";
import { checkMagicLinkPreviewStatus } from "@src/lib/qdb/services/magicLinkService";

export const dynamic = "force-dynamic";

export default async function VerifyMagicLinkPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string }>;
}) {
    const params = await searchParams;
    const rawToken = (params.token || "").trim();
    const isStillValid = await checkMagicLinkPreviewStatus(rawToken);
    const csrfToken = await getPortalCsrfToken(null);
    const extAuthTxId = await getPortalExtAuthTxId();

    if (!isStillValid) {
        return (
            <AuthCard
                title="Login link expired or already used"
                subtitle="This passwordless login URL is single-use and valid for 15 minutes."
                errorMessage="This login link has expired or was already consumed."
            >
                <Link href="/quickdb/login" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Request a New Login Link
                </Link>
            </AuthCard>
        );
    }

    return (
        <AuthCard
            title="Confirm Passwordless Sign-In"
            subtitle="Click below to complete verification. This extra confirmation protects your single-use link against automated email scanners."
            vscodeActive={Boolean(extAuthTxId)}
        >
            <form method="post" action="/api/quickdb/auth/email/verify" className="qdb-form-stack">
                <input type="hidden" name="csrf_token" value={csrfToken} />
                <input type="hidden" name="token" value={rawToken} />
                <button type="submit" className="qdb-btn qdb-btn-primary qdb-btn-full">
                    Verify &amp; Continue
                </button>
            </form>
        </AuthCard>
    );
}
