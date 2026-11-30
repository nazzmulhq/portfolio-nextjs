import { NextRequest } from "next/server";
import { QDB_OAUTH_STATE_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { buildSecureCookieOptions, ensureQdbReadyForRequest, redirect303 } from "@src/lib/qdb/http";
import { signCookiePayload } from "@src/lib/qdb/security";
import { buildOAuthStart } from "@src/lib/qdb/services/oauthService";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest) {
    await ensureQdbReadyForRequest();
    try {
        const start = buildOAuthStart("github");
        const stateCookie = signCookiePayload(
            {
                provider: "github",
                state: start.state,
                nonce: start.nonce,
                code_verifier: start.codeVerifier,
            },
            600,
        );
        const res = redirect303(start.authUrl);
        res.cookies.set(QDB_OAUTH_STATE_COOKIE_NAME, stateCookie, buildSecureCookieOptions(600, true));
        return res;
    } catch {
        return redirect303("/quickdb/login?error=oauth_unavailable");
    }
}
