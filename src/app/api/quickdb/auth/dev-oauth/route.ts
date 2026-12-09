import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, redirect303 } from "@src/lib/qdb/http";
import { parseFormDataPayload } from "@src/lib/qdb/routers/formHelpers";
import { extractClientIp } from "@src/lib/qdb/rateLimit";
import { completeOAuthRedirect } from "@src/lib/qdb/routers/oauthFlow";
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

    const provider = form.provider === "github" ? "github" : "google";
    const email = (form.email || `dev.${provider}@quickdb.local`).trim().toLowerCase();
    const name = (form.name || `QuickDB ${provider === "google" ? "Google" : "GitHub"} User`).trim();

    return completeOAuthRedirect({
        req,
        provider,
        returnedState: form.state || "",
        hasCode: true,
        resolveUser: (_saved, surface) =>
            completeDevSimulatedOAuth({
                provider,
                email,
                name,
                ipAddress: extractClientIp(req),
                userAgent: req.headers.get("user-agent") || "",
                surface,
            }),
    });
}
