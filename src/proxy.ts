import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { botBlockedResponse, checkBotAccess } from "./lib/qdb/botGuard";
import { getQdbConfig, qdbConfigProblem } from "./lib/qdb/config";
import {
    extractVerifiedCsrfCookie,
    generateCsrfToken,
    QDB_CSRF_COOKIE_NAME,
    signCsrfToken,
} from "./lib/qdb/csrf";

const THEME_INIT_HASH = "'sha256-0qa/ZWWD++pHle48Ca/8csL5NYiP4ZNwQpTvEOBGL2Q='";
/** sha256 of `display:none`, the only inline style React writes while streaming (hidden pending segments). */
const REACT_HIDDEN_SEGMENT_STYLE_HASH = "sha256-aqNNdDLnnrDOnTNdkJpYlAxKVJtLt9CtFLklmInuUAE=";

const GUIDE_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/quickdb`;

/**
 * QuickDB's production settings are missing or unsafe (the server log says
 * which): every QuickDB page and API answers 503 rather than running on
 * development keys. Visitors are pointed at the user guide, which still works.
 */
function backendUnavailable(pathname: string): NextResponse {
    const headers: Record<string, string> = {
        "Cache-Control": "no-store",
        "Retry-After": "300",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
    };
    if (pathname.startsWith("/api/quickdb")) {
        return NextResponse.json(
            {
                error: {
                    code: "SERVICE_UNAVAILABLE",
                    message: "QuickDB accounts are not available right now.",
                },
            },
            { status: 503, headers },
        );
    }
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>QuickDB accounts are unavailable</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f14;color:#e6edf3;font:16px/1.6 system-ui,sans-serif}main{max-width:32rem;padding:2rem}h1{font-size:1.4rem;margin:0 0 .5rem}a{color:#34d399}</style></head><body><main><h1>QuickDB accounts are not available right now</h1><p>Please try again later. The <a href="${GUIDE_URL}">QuickDB user guide</a> is still available.</p></main></body></html>`;
    return new NextResponse(html, {
        status: 503,
        headers: {
            ...headers,
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy":
                "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        },
    });
}

/** Paddle's checkout page (src/app/quickdb/(portal)/checkout), with or without the base path. */
export function isPaddleCheckoutPath(pathname: string): boolean {
    return /(?:^|\/)quickdb\/checkout\/?$/.test(pathname);
}

/**
 * Hosts Paddle.js uses, live and sandbox: the script from Paddle's CDN, the
 * payment overlay in a frame from buy.paddle.com, and its API calls. Taken from
 * Paddle.js v2 itself (Paddle publishes no CSP list); only the checkout page gets them.
 */
const PADDLE_SCRIPT_HOSTS = "https://cdn.paddle.com https://sandbox-cdn.paddle.com";
const PADDLE_FRAME_HOSTS = "https://buy.paddle.com https://sandbox-buy.paddle.com";
const PADDLE_CONNECT_HOSTS =
    "https://api.paddle.com https://sandbox-api.paddle.com https://create-checkout.paddle.com https://sandbox-create-checkout.paddle.com " +
    PADDLE_SCRIPT_HOSTS;

/** The portal's Content-Security-Policy for one request. */
export function portalCsp(
    nonce: string,
    opts: { isDev: boolean; nodeDev: boolean; paddleCheckout: boolean },
): string {
    const paddle = opts.paddleCheckout;
    return [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}' ${THEME_INIT_HASH}${opts.isDev ? " 'unsafe-eval'" : ""}${paddle ? ` ${PADDLE_SCRIPT_HOSTS}` : ""}`,
        // Browsers ignore 'unsafe-inline' whenever a nonce is listed, and the Next dev
        // overlay injects un-nonced styles, so `next dev` gets 'unsafe-inline' alone.
        // Paddle.js injects its own <style> and style attributes for the overlay, so
        // its checkout page does too.
        opts.nodeDev || paddle
            ? `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com${paddle ? ` ${PADDLE_SCRIPT_HOSTS}` : ""}`
            : `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
        // React streams a large page in pieces and parks each unfinished piece in
        // <svg|div hidden style="display:none"> until its script moves it into place.
        // Allow that exact attribute (by hash) and no other inline style.
        ...(opts.nodeDev || paddle
            ? []
            : [`style-src-attr 'unsafe-hashes' '${REACT_HIDDEN_SEGMENT_STYLE_HASH}'`]),
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https:",
        `connect-src 'self' https://api.stripe.com${paddle ? ` ${PADDLE_CONNECT_HOSTS}` : ""}`,
        `frame-src https://checkout.stripe.com https://billing.stripe.com${paddle ? ` ${PADDLE_FRAME_HOSTS}` : ""}`,
        "frame-ancestors 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self' https://checkout.stripe.com",
    ].join("; ");
}

export function proxy(req: NextRequest) {
    const { pathname } = req.nextUrl;
    if (qdbConfigProblem()) {
        return backendUnavailable(pathname);
    }
    const cfg = getQdbConfig();

    // Host Header Injection guard in production
    const reqHost = (req.headers.get("host") || "").toLowerCase();
    if (cfg.isProd && reqHost && !cfg.allowedHosts.includes(reqHost)) {
        return new NextResponse("Invalid Host header", { status: 400 });
    }

    // Active bot, scraper, headless-browser & AI-agent guard for QuickDB portal & APIs
    const botCheck = checkBotAccess(req);
    if (botCheck.blocked) {
        return botBlockedResponse(pathname);
    }

    const nonce = crypto.randomBytes(16).toString("base64");
    const isDev = !cfg.isProd;
    const isApi = pathname.startsWith("/api/quickdb");

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-nonce", nonce);

    let cspHeader = "";
    if (!isApi) {
        cspHeader = portalCsp(nonce, {
            isDev,
            nodeDev: process.env.NODE_ENV === "development",
            paddleCheckout: isPaddleCheckoutPath(pathname),
        });
        requestHeaders.set("Content-Security-Policy", cspHeader);
    }

    const response = NextResponse.next({
        request: { headers: requestHeaders },
    });

    if (cspHeader) {
        response.headers.set("Content-Security-Policy", cspHeader);
    }
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set(
        "Permissions-Policy",
        "geolocation=(), camera=(), microphone=(self)",
    );
    response.headers.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private",
    );
    response.headers.set("Pragma", "no-cache");
    response.headers.set(
        "X-Robots-Tag",
        "noindex, nofollow, noarchive, noai, noimageai",
    );
    response.headers.set(
        "Content-Signal",
        "ai-train=no, ai-input=no, search=no",
    );
    if (cfg.isProd || cfg.siteUrl.startsWith("https://")) {
        response.headers.set(
            "Strict-Transport-Security",
            "max-age=63072000; includeSubDomains; preload",
        );
    }

    // Issue pre-auth signed CSRF cookie on GET portal navigations if missing/invalid
    if (!isApi && req.method === "GET") {
        const existingCookie = req.cookies.get(QDB_CSRF_COOKIE_NAME)?.value;
        if (!extractVerifiedCsrfCookie(existingCookie)) {
            const rawCsrf = generateCsrfToken();
            response.cookies.set(QDB_CSRF_COOKIE_NAME, signCsrfToken(rawCsrf), {
                httpOnly: true,
                secure: cfg.isProd || cfg.siteUrl.startsWith("https://"),
                sameSite: "lax",
                path: "/",
                maxAge: 3600,
            });
        }
    }

    return response;
}

// The QuickDB user guide is static and indexable: /quickdb itself plus one URL
// space per guide section (/quickdb/get-started/…, /quickdb/query/…). A
// per-request CSP nonce would block its prerendered inline scripts, so the
// matcher requires a path after /quickdb/ and skips the guide's sections (each
// name exactly: "data" but not "database"). Keep the list in step with the
// sections in src/components/quickdb-docs/nav.ts (plus "legal", the Terms,
// Privacy and Refunds pages in legalPages.ts) and with GUIDE_AREAS in
// security-headers.mjs (which covers the paths skipped here);
// tests/quickdb-docs.test.ts and tests/security-headers.test.ts check it. Next
// needs the matcher as literal strings.
export const config = {
    matcher: [
        "/quickdb/((?!(?:get-started|connections|query|data|visualize|schema|tools|ai|mcp|reference|legal)(?:/|$)).+)",
        "/api/quickdb/:path*",
        "/p/quickdb/((?!(?:get-started|connections|query|data|visualize|schema|tools|ai|mcp|reference|legal)(?:/|$)).+)",
    ],
};
