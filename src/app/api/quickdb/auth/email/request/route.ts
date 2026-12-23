import { NextRequest, NextResponse } from "next/server";
import { verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, readExtAuthTxFromRequest, redirect303 } from "@src/lib/qdb/http";
import { extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { parseFormDataPayload } from "@src/lib/qdb/routers/formHelpers";
import { magicLinkRequestSchema } from "@src/lib/qdb/sanitize";
import { requestMagicLink } from "@src/lib/qdb/services/magicLinkService";
import { getPlatformPolicy } from "@src/lib/qdb/services/platformPolicyService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const ipAddress = extractClientIp(req);
    const form = await parseFormDataPayload(req);
    const loginPage = "/quickdb/login";

    // Honeypot trap: automated bots that populate hidden fields are rejected before sending email.
    if (form.company_website && form.company_website.trim().length > 0) {
        await logSecurityEvent({
            eventType: "BOT_HONEYPOT",
            severity: "high",
            ipAddress,
            userAgent: req.headers.get("user-agent") || "",
            requestPath: req.nextUrl.pathname,
            metadata: { field: "company_website" },
        });
        return NextResponse.json(
            { error: { code: "BOT_ACCESS_DENIED", message: "Automated access is not permitted." } },
            { status: 403, headers: { "Cache-Control": "no-store" } },
        );
    }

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

    const policy = await getPlatformPolicy();
    if (!policy.loginMethods.email) {
        return redirect303(`${loginPage}?error=method_disabled`);
    }

    const parsed = magicLinkRequestSchema.safeParse({
        email: form.email,
        csrf_token: form.csrf_token,
    });
    if (!parsed.success) {
        return redirect303(`${loginPage}?error=invalid_email`);
    }

    const outcome = await requestMagicLink({
        email: parsed.data.email,
        extAuthTxId: readExtAuthTxFromRequest(req),
        ipAddress,
    });

    if (!outcome.ok && outcome.rateLimited) {
        return redirect303(`${loginPage}?error=rate_limited`);
    }

    const params = new URLSearchParams();
    if (outcome.devPreviewKey) params.set("preview", outcome.devPreviewKey);
    const query = params.toString();
    return redirect303(`/quickdb/check-email${query ? `?${query}` : ""}`);
}
