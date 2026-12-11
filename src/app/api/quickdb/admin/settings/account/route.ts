import { NextRequest } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { designationFromForm } from "@src/lib/qdb/designations";
import { buildSecureCookieOptions, redirect303 } from "@src/lib/qdb/http";
import { PROFILE_PAGE, withFlash } from "@src/lib/qdb/portalPaths";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { accountProfileSchema } from "@src/lib/qdb/sanitize";
import {
    deactivateUserAccount,
    removeProfilePhoto,
    saveProfilePhoto,
    updateAccountProfile,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(req, { errorRedirectBase: PROFILE_PAGE }, async ({ session, form, files, ipAddress }) => {
        if (form.action === "deactivate") {
            await deactivateUserAccount(session.user.id, ipAddress);
            const res = redirect303("/quickdb/login?error=account_deactivated");
            res.cookies.set(QDB_SESSION_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
            return res;
        }

        if (form.action === "photo") {
            const file = files.photo;
            if (!file) return redirect303(withFlash(PROFILE_PAGE, "error", "photo_missing"));
            const result = await saveProfilePhoto(session.user.id, Buffer.from(await file.arrayBuffer()));
            return redirect303(withFlash(PROFILE_PAGE, result.ok ? "ok" : "error", result.ok ? "photo_saved" : result.code));
        }

        if (form.action === "photo_remove") {
            await removeProfilePhoto(session.user.id);
            return redirect303(withFlash(PROFILE_PAGE, "ok", "photo_removed"));
        }

        const parsed = accountProfileSchema.safeParse({
            name: form.name,
            designation: designationFromForm(form),
            organization: form.organization || "",
            csrf_token: form.csrf_token,
        });
        if (!parsed.success) {
            return redirect303(
                withFlash(PROFILE_PAGE, "error", parsed.error.issues[0]?.message || "Invalid account profile inputs."),
            );
        }

        await updateAccountProfile({
            userId: session.user.id,
            name: parsed.data.name,
            designation: parsed.data.designation,
            organization: parsed.data.organization,
            ipAddress,
        });
        return redirect303(withFlash(PROFILE_PAGE, "ok", "saved"));
    });
}
