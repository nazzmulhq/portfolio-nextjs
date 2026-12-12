import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { CsrfInput } from "@src/components/quickdb-portal/ui";
import { getPortalCsrfToken, getPortalExtAuthTxId } from "@src/lib/qdb/portalAuth";
import { checkMagicLinkPreviewStatus } from "@src/lib/qdb/services/magicLinkService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Confirm sign-in" };

export default async function VerifyMagicLinkPage({ searchParams }: PageProps<"/quickdb/auth/email/verify">) {
    const params = await searchParams;
    const rawToken = (firstParam(params.token) || "").trim();
    const [isStillValid, csrfToken, extAuthTxId] = await Promise.all([
        checkMagicLinkPreviewStatus(rawToken),
        getPortalCsrfToken(null),
        getPortalExtAuthTxId(),
    ]);

    if (!isStillValid) {
        return (
            <AuthCard title="That link has expired" subtitle="Sign-in links work once and expire after 15 minutes.">
                <Link href="/quickdb/login" className="qdb-btn qdb-btn-primary qdb-btn-block">
                    Request a new link
                </Link>
            </AuthCard>
        );
    }

    return (
        <AuthCard
            title="Continue to QuickDB"
            subtitle="One more click confirms it's you. This step stops email scanners from using your link."
            vscodeActive={Boolean(extAuthTxId)}
        >
            <form method="post" action="/api/quickdb/auth/email/verify" className="qdb-form">
                <CsrfInput token={csrfToken} />
                <input type="hidden" name="token" value={rawToken} />
                <SubmitButton block pendingLabel="Signing in">
                    Sign in
                </SubmitButton>
            </form>
        </AuthCard>
    );
}
