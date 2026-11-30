import { NextRequest } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { buildSecureCookieOptions, redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { accountProfileSchema } from "@src/lib/qdb/sanitize";
import { deactivateUserAccount, updateAccountProfile } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/admin/settings/account" },
        async ({ session, form, ipAddress }) => {
            if (form.action === "deactivate") {
                await deactivateUserAccount(session.user.id, ipAddress);
                const res = redirect303("/quickdb/login?error=account_deactivated");
                res.cookies.set(QDB_SESSION_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
                return res;
            }

            const parsed = accountProfileSchema.safeParse({
                name: form.name,
                designation: form.designation,
                organization: form.organization || "",
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                const msg = encodeURIComponent(
                    parsed.error.issues[0]?.message || "Invalid account profile inputs.",
                );
                return redirect303(`/quickdb/admin/settings/account?error=${msg}`);
            }

            await updateAccountProfile({
                userId: session.user.id,
                name: parsed.data.name,
                designation: parsed.data.designation,
                organization: parsed.data.organization,
                ipAddress,
            });
            return redirect303("/quickdb/admin/settings/account?ok=saved");
        },
    );
}
