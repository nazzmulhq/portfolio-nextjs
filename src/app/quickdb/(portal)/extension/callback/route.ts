import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { QDB_EXT_TX_COOKIE_NAME, QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import {
    buildSecureCookieOptions,
    ensureQdbReadyForRequest,
    readExtAuthTxFromRequest,
    redirect303,
} from "@src/lib/qdb/http";
import { escapeHtml } from "@src/lib/qdb/sanitize";
import { issueExtensionAuthorizationCode } from "@src/lib/qdb/services/extensionAuthService";
import {
    ensureFallbackPlan,
    getRequiredOnboardingStep,
} from "@src/lib/qdb/services/onboardingService";
import { getPlatformPolicy } from "@src/lib/qdb/services/platformPolicyService";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";
import { MEMBER_HOME } from "@src/lib/qdb/portalPaths";
import { QDB_AUTH_ICON_DATA_URI } from "@src/lib/qdb/authIcon";

export const dynamic = "force-dynamic";

// Looks exactly like the "Authentication Successful" page the extension's
// loopback server answers with (quickdb src/auth/loginFlow.ts callbackHtml), so
// the moment between the two pages can't be seen. Keep them in step.
function renderDeepLinkHandoffHtml(deepLinkUrl: string, nonce: string): string {
    const safeHref = escapeHtml(deepLinkUrl);
    const safeJsUrl = JSON.stringify(deepLinkUrl).replace(/</g, "\\u003c");
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Authentication Successful — QuickDB</title>
    <link rel="icon" type="image/png" href="${QDB_AUTH_ICON_DATA_URI}" />
    <style nonce="${nonce}">
      body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:#0f1117;color:#e7eaf0;font-family:system-ui,-apple-system,sans-serif}
      .card{max-width:440px;padding:32px 28px 28px;border:1px solid #2a2f3d;border-radius:12px;background:#181b23;text-align:center}
      .logo{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:18px;font-weight:700;font-size:18px;letter-spacing:.2px}
      .logo img{width:44px;height:44px}
      h2{margin:0 0 8px}
      .btn{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:8px;background:#2f6feb;color:#fff;text-decoration:none;font-weight:600}
      p{color:#98a2b3;margin:0}
    </style>
  </head>
  <body>
    <div class="card">
      <div class="logo"><img src="${QDB_AUTH_ICON_DATA_URI}" alt="" /><span>QuickDB</span></div>
      <h2>Authentication Successful</h2>
      <p>Almost done — click Open in VS Code to unlock QuickDB.</p>
      <a class="btn" href="${safeHref}">Return to VS Code</a>
    </div>
    <script nonce="${nonce}">window.location.replace(${safeJsUrl});</script>
  </body>
</html>`;
}

export async function GET(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
    const session = await getWebSessionByToken(rawSession);

    if (!session) {
        return redirect303("/quickdb/login?error=session_required");
    }
    if (!session.user.isActive) {
        return redirect303("/quickdb/login?error=account_suspended");
    }

    const policy = await getPlatformPolicy();
    const pendingStep = getRequiredOnboardingStep(session.user, policy);
    if (pendingStep) {
        return redirect303(`/quickdb/onboarding/${pendingStep}`);
    }

    const txId = readExtAuthTxFromRequest(req) || req.nextUrl.searchParams.get("tx_id");
    if (!txId) {
        return redirect303(MEMBER_HOME);
    }

    await ensureFallbackPlan(session.user.id);
    const issued = await issueExtensionAuthorizationCode({
        txId,
        userId: session.user.id,
    });

    if (!issued.ok) {
        if (issued.code === "ONBOARDING_INCOMPLETE") {
            return redirect303("/quickdb/onboarding/step-1");
        }
        if (issued.code === "SUBSCRIPTION_REQUIRED") {
            return redirect303(
                policy.planMode === "login_only"
                    ? `${MEMBER_HOME}?error=no_active_plan`
                    : "/quickdb/settings/billing?error=subscription_required",
            );
        }
        return redirect303("/quickdb/link-expired");
    }

    // Always a page that hands off by script, never a 303 to the client. A new
    // member reaches this route by submitting their last onboarding form, and the
    // portal CSP's form-action covers every redirect after a form submission: a
    // 303 to the extension's http://127.0.0.1 loopback (or a vscode:// link) would
    // be blocked silently, leaving them on the onboarding page instead of back in
    // VS Code. A script navigation isn't a form submission.
    const nonce = req.headers.get("x-nonce") || crypto.randomBytes(16).toString("base64");
    const response = new NextResponse(renderDeepLinkHandoffHtml(issued.redirectUrl, nonce), {
        status: 200,
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, no-cache, must-revalidate, private",
            "Content-Security-Policy": `default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';`,
        },
    });
    response.cookies.set(QDB_EXT_TX_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
    return response;
}
