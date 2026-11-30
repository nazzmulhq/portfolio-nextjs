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
    const isAdmin = firstParam(params.intent) === "admin";
    const [isStillValid, csrfToken, extAuthTxId] = await Promise.all([
        checkMagicLinkPreviewStatus(rawToken),
        getPortalCsrfToken(null),
        getPortalExtAuthTxId(),
    ]);

    if (!isStillValid) {
        return (
            <AuthCard
                variant={isAdmin ? "admin" : "member"}
                title="That link has expired"
                subtitle="Sign-in links work once and expire after 15 minutes."
            >
                <Link
                    href={isAdmin ? "/quickdb/admin/login" : "/quickdb/login"}
                    className="qdb-btn qdb-btn-primary qdb-btn-block"
                >
                    Request a new link
                </Link>
            </AuthCard>
        );
    }

    return (
        <AuthCard
            variant={isAdmin ? "admin" : "member"}
            title={isAdmin ? "Continue to the admin console" : "Continue to QuickDB"}
            subtitle="One more click confirms it's you. This step stops email scanners from using your link."
            vscodeActive={Boolean(extAuthTxId)}
        >
            <form method="post" action="/api/quickdb/auth/email/verify" className="qdb-form">
                <CsrfInput token={csrfToken} />
                <input type="hidden" name="token" value={rawToken} />
                {isAdmin && <input type="hidden" name="intent" value="admin" />}
                <SubmitButton block pendingLabel="Signing in">
                    Sign in
                </SubmitButton>
            </form>
        </AuthCard>
    );
}
