import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import {
    beginMfaEnrollment,
    confirmAndEnableMfa,
    stashRecoveryCodesForDisplay,
    verifyUserMfaChallenge,
} from "@src/lib/qdb/services/settingsService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";
import { ADMIN_OVERVIEW } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const MFA_PAGE = "/quickdb/admin/login/mfa";

// Deliberately not `requireAdminPermission`: that option itself redirects
// unverified admins here, so the MFA step checks admin access on its own.
export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: MFA_PAGE, allowDuringMaintenance: true },
        async ({ session, form, ipAddress, userAgent }) => {
            if (!hasAdminAccess(session.user)) {
                return redirect303("/quickdb/admin/login?error=not_admin");
            }

            const action = form.action;
            if (action === "verify") {
                const ok = await verifyUserMfaChallenge({
                    userId: session.user.id,
                    sessionId: session.sessionId,
                    code: form.totp_code || "",
                });
                if (!ok) {
                    await logSecurityEvent({
                        eventType: "ADMIN_MFA_FAILED",
                        severity: "medium",
                        userId: session.user.id,
                        ipAddress,
                        userAgent,
                        requestPath: req.nextUrl.pathname,
                    });
                    return redirect303(`${MFA_PAGE}?error=invalid_mfa_code`);
                }
                return redirect303(`${ADMIN_OVERVIEW}?ok=mfa_verified`);
            }

            if (action === "start") {
                await beginMfaEnrollment(session.user.id, session.user.email);
                return redirect303(`${MFA_PAGE}?setup=1`);
            }

            if (action === "enable") {
                const res = await confirmAndEnableMfa({
                    userId: session.user.id,
                    sessionId: session.sessionId,
                    totpCode: form.totp_code || "",
                    ipAddress,
                });
                if (!res.ok) {
                    return redirect303(`${MFA_PAGE}?setup=1&error=${encodeURIComponent(res.message)}`);
                }
                await stashRecoveryCodesForDisplay(session.user.id, res.recoveryCodes);
                return redirect303(`${MFA_PAGE}?codes=1`);
            }

            return redirect303(MFA_PAGE);
        },
    );
}
