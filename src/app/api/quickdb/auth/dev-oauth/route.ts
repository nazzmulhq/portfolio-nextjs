import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { timingSafeEqualStr } from "@src/lib/qdb/crypto";
import { QDB_OAUTH_STATE_COOKIE_NAME, verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import {
    buildSecureCookieOptions,
    ensureQdbReadyForRequest,
    readExtAuthTxFromRequest,
    redirect303,
} from "@src/lib/qdb/http";
import { extractClientIp } from "@src/lib/qdb/rateLimit";
import { parseFormDataPayload } from "@src/lib/qdb/routers/formHelpers";
import { finalizeWebAuthenticationRedirect } from "@src/lib/qdb/routers/webAuthHelper";
import { verifyCookiePayload } from "@src/lib/qdb/security";
import { completeDevSimulatedOAuth } from "@src/lib/qdb/services/oauthService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        return redirect303("/quickdb/login?error=dev_auth_disabled");
    }

    await ensureQdbReadyForRequest();
    const form = await parseFormDataPayload(req);
    const csrfCheck = verifyWebFormCsrf({ req, submittedToken: form.csrf_token });
    if (!csrfCheck.ok) {
        return redirect303("/quickdb/login?error=csrf_failed");
    }

    const rawCookie = req.cookies.get(QDB_OAUTH_STATE_COOKIE_NAME)?.value;
    const saved = verifyCookiePayload<{ provider?: string; state?: string }>(rawCookie);
    const provider = form.provider === "github" ? "github" : "google";

    if (!saved || saved.provider !== provider || !saved.state || !timingSafeEqualStr(form.state || "", saved.state)) {
        return redirect303("/quickdb/login?error=oauth_state_invalid");
    }

    const email = (form.email || `dev.${provider}@quickdb.local`).trim().toLowerCase();
    const name = (form.name || `QuickDB ${provider === "google" ? "Google" : "GitHub"} User`).trim();
    const extAuthTxId = readExtAuthTxFromRequest(req);

    const result = await completeDevSimulatedOAuth({
        provider,
        email,
        name,
        ipAddress: extractClientIp(req),
        userAgent: req.headers.get("user-agent") || "",
        surface: extAuthTxId ? "vscode" : "web",
    });

    const res = await finalizeWebAuthenticationRedirect({
        req,
        user: result.user,
        extAuthTxId,
    });
    res.cookies.set(QDB_OAUTH_STATE_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
    return res;
}
