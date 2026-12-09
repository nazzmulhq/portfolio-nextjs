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

export const dynamic = "force-dynamic";

function renderDeepLinkHandoffHtml(deepLinkUrl: string, nonce: string): string {
    const safeHref = escapeHtml(deepLinkUrl);
    const safeJsUrl = JSON.stringify(deepLinkUrl).replace(/</g, "\\u003c");
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Complete Sign-In — QuickDB</title>
    <style nonce="${nonce}">
      /* Same background as the extension's "Authentication Successful" page that loads next. */
      body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#0f1117; color:#e6ecf5; display:grid; place-items:center; min-height:100vh; padding:24px; }
      .card { max-width:460px; width:100%; background:#0b0e16; border:1px solid rgba(230,236,245,0.12); border-radius:16px; padding:32px; box-shadow:0 20px 60px rgba(0,0,0,0.6); opacity:0; animation: qdb-reveal .25s ease 2.5s forwards; }
      /* The script below navigates away at once, so the card would only flash for a
         split second before the extension's page. Show it only if we're still here. */
      @keyframes qdb-reveal { to { opacity:1; } }
      .badge { display:inline-block; font-size:12px; font-weight:700; color:#3fdd9f; background:rgba(63,221,159,0.12); padding:4px 10px; border-radius:999px; margin-bottom:14px; }
      h1 { margin:0 0 10px; font-size:22px; }
      p { margin:0 0 20px; color:#8a97ad; font-size:14px; line-height:1.6; }
      .actions { display:flex; gap:12px; flex-wrap:wrap; align-items:center; }
      .btn-primary { display:inline-block; background:#3fdd9f; color:#03130d; font-weight:700; padding:10px 18px; border-radius:8px; text-decoration:none; font-size:14px; }
      .btn-secondary { display:inline-block; color:#b6c2d6; font-size:13px; text-decoration:underline; }
    </style>
  </head>
  <body>
    <main class="card">
      <span class="badge">Authorized · Returning to QuickDB</span>
      <h1>Opening QuickDB Client</h1>
      <p>Your account is authenticated and ready. Click the button below if your editor or desktop client did not open automatically.</p>
      <div class="actions">
        <a class="btn-primary" href="${safeHref}">Open QuickDB</a>
        <a class="btn-secondary" href="/quickdb/settings/billing">Stay in Web Portal</a>
      </div>
    </main>
    <script nonce="${nonce}">window.location.href = ${safeJsUrl};</script>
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
            "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';`,
        },
    });
    response.cookies.set(QDB_EXT_TX_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
    return response;
}
