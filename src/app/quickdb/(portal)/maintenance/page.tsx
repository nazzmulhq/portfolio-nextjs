import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { CsrfInput } from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, getPortalSession } from "@src/lib/qdb/portalAuth";
import { hasAdminAccess } from "@src/lib/qdb/services/types";
import { ADMIN_OVERVIEW } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Maintenance" };

export default async function MaintenancePage() {
    const [session, policy] = await Promise.all([getPortalSession(), getPortalPolicy()]);
    if (!policy.maintenanceMode) {
        // The login page forwards signed-in users to their workspace.
        redirect("/quickdb/login");
    }
    const isAdmin = Boolean(session && hasAdminAccess(session.user));

    return (
        <AuthCard
            title="QuickDB is down for maintenance"
            subtitle={
                policy.maintenanceMessage ||
                "We're making improvements and will be back shortly. Your data and settings are safe."
            }
        >
            <div className="qdb-btn-row">
                {isAdmin && (
                    <Link href={ADMIN_OVERVIEW} className="qdb-btn qdb-btn-primary">
                        Open admin console
                    </Link>
                )}
                {session ? (
                    <form method="post" action="/api/quickdb/web/logout" className="qdb-inline-form">
                        <CsrfInput token={session.csrfToken} />
                        <SubmitButton variant="secondary" pendingLabel="Signing out">
                            Sign out
                        </SubmitButton>
                    </form>
                ) : (
                    <Link href="/quickdb/login" className="qdb-btn qdb-btn-secondary">
                        Back to sign-in
                    </Link>
                )}
            </div>
        </AuthCard>
    );
}
