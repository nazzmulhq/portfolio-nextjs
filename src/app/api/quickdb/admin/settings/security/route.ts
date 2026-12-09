import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import {
    revokeAllUserSessions,
    revokeDeviceForUser,
    revokeWebSessionByIdForUser,
} from "@src/lib/qdb/services/sessionService";
import {
    beginMfaEnrollment,
    confirmAndEnableMfa,
    stashRecoveryCodesForDisplay,
    verifyUserMfaChallenge,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/settings/account" },
        async ({ session, form, ipAddress }) => {
            const action = form.action;

            if (action === "mfa_start") {
                await beginMfaEnrollment(session.user.id, session.user.email);
                return redirect303("/quickdb/settings/account?mfa_setup=1#security");
            }

            if (action === "mfa_enable") {
                const res = await confirmAndEnableMfa({
                    userId: session.user.id,
                    sessionId: session.sessionId,
                    totpCode: form.totp_code || "",
                    ipAddress,
                });
                if (!res.ok) {
                    return redirect303(
                        `/quickdb/settings/account?mfa_setup=1&error=${encodeURIComponent(res.message)}`,
                    );
                }
                await stashRecoveryCodesForDisplay(session.user.id, res.recoveryCodes);
                return redirect303("/quickdb/settings/account?ok=mfa_enabled&codes=1#security");
            }

            if (action === "mfa_verify") {
                const ok = await verifyUserMfaChallenge({
                    userId: session.user.id,
                    sessionId: session.sessionId,
                    code: form.totp_code || "",
                });
                if (!ok) {
                    return redirect303(
                        "/quickdb/admin/login/mfa?error=invalid_mfa_code",
                    );
                }
                return redirect303("/quickdb/admin/users?ok=mfa_verified");
            }

            if (action === "revoke_web_session" && form.target_id) {
                await revokeWebSessionByIdForUser(form.target_id, session.user.id);
                return redirect303("/quickdb/settings/account?ok=session_revoked");
            }

            if (action === "revoke_device" && form.target_id) {
                await revokeDeviceForUser(form.target_id, session.user.id);
                return redirect303("/quickdb/settings/account?ok=device_revoked");
            }

            if (action === "logout_all") {
                await revokeAllUserSessions(session.user.id);
                return redirect303("/quickdb/login?ok=logged_out_all");
            }

            return redirect303("/quickdb/settings/account");
        },
    );
}
