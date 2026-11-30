import { NextRequest } from "next/server";
import { verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, readExtAuthTxFromRequest, redirect303 } from "@src/lib/qdb/http";
import { extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { parseFormDataPayload } from "@src/lib/qdb/routers/formHelpers";
import { magicLinkRequestSchema } from "@src/lib/qdb/sanitize";
import { requestMagicLink } from "@src/lib/qdb/services/magicLinkService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const ipAddress = extractClientIp(req);
    const form = await parseFormDataPayload(req);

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
        return redirect303("/quickdb/login?error=csrf_failed");
    }

    const parsed = magicLinkRequestSchema.safeParse({
        email: form.email,
        csrf_token: form.csrf_token,
    });
    if (!parsed.success) {
        return redirect303("/quickdb/login?error=invalid_email");
    }

    const extAuthTxId = readExtAuthTxFromRequest(req);
    const outcome = await requestMagicLink({
        email: parsed.data.email,
        extAuthTxId,
        ipAddress,
    });

    if (!outcome.ok && outcome.rateLimited) {
        return redirect303("/quickdb/login?error=rate_limited");
    }

    const previewParam = outcome.devPreviewKey
        ? `?preview=${encodeURIComponent(outcome.devPreviewKey)}`
        : "";
    return redirect303(`/quickdb/check-email${previewParam}`);
}
