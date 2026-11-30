import { NextRequest } from "next/server";
import { verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, readExtAuthTxFromRequest, redirect303 } from "@src/lib/qdb/http";
import { extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { parseFormDataPayload } from "@src/lib/qdb/routers/formHelpers";
import {
    finalizeWebAuthenticationRedirect,
    parseLoginIntent,
} from "@src/lib/qdb/routers/webAuthHelper";
import { consumeMagicLink } from "@src/lib/qdb/services/magicLinkService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const ipAddress = extractClientIp(req);
    const userAgent = req.headers.get("user-agent") || "";
    const form = await parseFormDataPayload(req);
    const intent = parseLoginIntent(form.intent);
    const loginPage = intent === "admin" ? "/quickdb/admin/login" : "/quickdb/login";

    const csrfCheck = verifyWebFormCsrf({
        req,
        submittedToken: form.csrf_token,
    });
    if (!csrfCheck.ok) {
        await logSecurityEvent({
            eventType: "CSRF_FAIL",
            severity: "high",
            ipAddress,
            userAgent,
            requestPath: req.nextUrl.pathname,
            metadata: { reason: csrfCheck.reason },
        });
        return redirect303(`${loginPage}?error=csrf_failed`);
    }

    const rawToken = (form.token || "").trim();
    if (!rawToken) {
        return redirect303("/quickdb/link-expired");
    }

    const verified = await consumeMagicLink({
        rawToken,
        ipAddress,
        userAgent,
    });

    if (!verified.ok) {
        if (verified.reason === "suspended") {
            return redirect303(`${loginPage}?error=account_suspended`);
        }
        if (verified.reason === "signups_closed" || verified.reason === "domain_not_allowed") {
            return redirect303(`${loginPage}?error=${verified.reason}`);
        }
        return redirect303("/quickdb/link-expired");
    }

    const cookieTx = readExtAuthTxFromRequest(req);
    return finalizeWebAuthenticationRedirect({
        req,
        user: verified.user,
        extAuthTxId: verified.extAuthTxId || cookieTx,
        intent,
    });
}
