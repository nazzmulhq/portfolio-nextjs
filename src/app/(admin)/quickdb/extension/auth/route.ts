import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { QDB_EXT_TX_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { buildSecureCookieOptions, ensureQdbReadyForRequest, redirect303 } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp } from "@src/lib/qdb/rateLimit";
import { escapeHtml } from "@src/lib/qdb/sanitize";
import { signCookiePayload } from "@src/lib/qdb/security";
import { consumeExtensionLaunchToken } from "@src/lib/qdb/services/extensionAuthService";

export const dynamic = "force-dynamic";

function render410Html(message: string, nonce: string): string {
    const safeMsg = escapeHtml(message);
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Login Link Expired — QuickDB</title>
    <style nonce="${nonce}">
      body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#05060a; color:#e6ecf5; display:grid; place-items:center; min-height:100vh; padding:24px; }
      .card { max-width:460px; width:100%; background:#0b0e16; border:1px solid rgba(230,236,245,0.12); border-radius:16px; padding:32px; box-shadow:0 20px 60px rgba(0,0,0,0.6); }
      .badge { display:inline-block; font-size:12px; font-weight:700; color:#ff7a3d; background:rgba(255,122,61,0.12); padding:4px 10px; border-radius:999px; margin-bottom:14px; }
      h1 { margin:0 0 10px; font-size:22px; }
      p { margin:0 0 20px; color:#8a97ad; font-size:14px; line-height:1.6; }
      a { display:inline-block; background:#3fdd9f; color:#03130d; font-weight:700; padding:10px 18px; border-radius:8px; text-decoration:none; font-size:14px; }
    </style>
  </head>
  <body>
    <main class="card">
      <span class="badge">410 Gone · Single-Use 30s Token</span>
      <h1>Login Link Expired or Already Used</h1>
      <p>${safeMsg}</p>
      <a href="/quickdb/login">Open Web Portal Login</a>
    </main>
  </body>
</html>`;
}

export async function GET(req: NextRequest) {
    // Prevent browser address-bar prefetch / link preview bots from burning the 1-time 30s token
    const purpose = (
        req.headers.get("sec-purpose") ||
        req.headers.get("purpose") ||
        ""
    ).toLowerCase();
    if (purpose.includes("prefetch") || purpose.includes("preview")) {
        return new NextResponse(null, { status: 204 });
    }

    await ensureQdbReadyForRequest();
    const ip = extractClientIp(req);
    const rate = await enforceRateLimit("ext_launch_visit", ip, 30, 60);
    const nonce = req.headers.get("x-nonce") || crypto.randomBytes(16).toString("base64");

    if (!rate.allowed) {
        return new NextResponse(
            render410Html("Too many link attempts. Please wait a minute and click Login in VS Code again.", nonce),
            {
                status: 429,
                headers: {
                    "Content-Type": "text/html; charset=utf-8",
                    "Cache-Control": "no-store",
                },
            },
        );
    }

    const token = req.nextUrl.searchParams.get("token") || "";
    const txId = await consumeExtensionLaunchToken(token);

    if (!txId) {
        return new NextResponse(
            render410Html(
                "This login link has expired (30-second limit) or has already been used. Please click Login in VS Code to generate a fresh link.",
                nonce,
            ),
            {
                status: 410,
                headers: {
                    "Content-Type": "text/html; charset=utf-8",
                    "Cache-Control": "no-store, no-cache, must-revalidate, private",
                    "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}';`,
                },
            },
        );
    }

    const cfg = getQdbConfig();
    const signedTx = signCookiePayload({ tx_id: txId }, cfg.extAuthTxTtlSeconds);
    const response = redirect303("/quickdb/login?vscode=1");
    response.cookies.set(
        QDB_EXT_TX_COOKIE_NAME,
        signedTx,
        buildSecureCookieOptions(cfg.extAuthTxTtlSeconds, true),
    );
    return response;
}
