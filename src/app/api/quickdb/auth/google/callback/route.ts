import { NextRequest } from "next/server";
import { QDB_OAUTH_STATE_COOKIE_NAME } from "@src/lib/qdb/csrf";
import {
    buildSecureCookieOptions,
    ensureQdbReadyForRequest,
    readExtAuthTxFromRequest,
    redirect303,
} from "@src/lib/qdb/http";
import { extractClientIp } from "@src/lib/qdb/rateLimit";
import { finalizeWebAuthenticationRedirect } from "@src/lib/qdb/routers/webAuthHelper";
import { timingSafeEqualStr } from "@src/lib/qdb/crypto";
import { verifyCookiePayload } from "@src/lib/qdb/security";
import { completeGoogleOAuth } from "@src/lib/qdb/services/oauthService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const code = req.nextUrl.searchParams.get("code") || "";
    const state = req.nextUrl.searchParams.get("state") || "";
    const rawCookie = req.cookies.get(QDB_OAUTH_STATE_COOKIE_NAME)?.value;
    const saved = verifyCookiePayload<{
        provider?: string;
        state?: string;
        nonce?: string;
        code_verifier?: string;
    }>(rawCookie);

    if (
        !saved ||
        saved.provider !== "google" ||
        !saved.state ||
        !code ||
        !timingSafeEqualStr(state, saved.state)
    ) {
        return redirect303("/quickdb/login?error=oauth_state_invalid");
    }

    const extAuthTxId = readExtAuthTxFromRequest(req);
    try {
        const result = await completeGoogleOAuth({
            code,
            codeVerifier: saved.code_verifier || "",
            expectedNonce: saved.nonce || "",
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
    } catch {
        return redirect303("/quickdb/login?error=oauth_failed");
    }
}
