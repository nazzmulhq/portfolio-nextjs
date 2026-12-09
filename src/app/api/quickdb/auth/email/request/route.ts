import { NextRequest } from "next/server";
import { verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, readExtAuthTxFromRequest, redirect303 } from "@src/lib/qdb/http";
import { extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { parseFormDataPayload } from "@src/lib/qdb/routers/formHelpers";
import { parseLoginIntent } from "@src/lib/qdb/routers/webAuthHelper";
import { magicLinkRequestSchema } from "@src/lib/qdb/sanitize";
import { requestMagicLink } from "@src/lib/qdb/services/magicLinkService";
import { getPlatformPolicy } from "@src/lib/qdb/services/platformPolicyService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const ipAddress = extractClientIp(req);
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
            userAgent: req.headers.get("user-agent") || "",
            requestPath: req.nextUrl.pathname,
            metadata: { reason: csrfCheck.reason },
        });
        return redirect303(`${loginPage}?error=csrf_failed`);
    }

    // Admins can always use email sign-in, so disabling it never locks the console.
    const policy = await getPlatformPolicy();
    if (intent === "member" && !policy.loginMethods.email) {
        return redirect303(`${loginPage}?error=method_disabled`);
    }

    const parsed = magicLinkRequestSchema.safeParse({
        email: form.email,
        csrf_token: form.csrf_token,
    });
    if (!parsed.success) {
        return redirect303(`${loginPage}?error=invalid_email`);
    }

    const extAuthTxId = intent === "member" ? readExtAuthTxFromRequest(req) : null;
    const outcome = await requestMagicLink({
        email: parsed.data.email,
        extAuthTxId,
        ipAddress,
        intent,
    });

    if (!outcome.ok && outcome.rateLimited) {
        return redirect303(`${loginPage}?error=rate_limited`);
    }

    const params = new URLSearchParams();
    if (outcome.devPreviewKey) params.set("preview", outcome.devPreviewKey);
    if (intent === "admin") params.set("intent", "admin");
    const query = params.toString();
    return redirect303(`/quickdb/check-email${query ? `?${query}` : ""}`);
}
