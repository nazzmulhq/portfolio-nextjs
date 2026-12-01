import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getQdbConfig } from "./lib/qdb/config";
import {
    extractVerifiedCsrfCookie,
    generateCsrfToken,
    QDB_CSRF_COOKIE_NAME,
    signCsrfToken,
} from "./lib/qdb/csrf";

const THEME_INIT_HASH = "'sha256-0qa/ZWWD++pHle48Ca/8csL5NYiP4ZNwQpTvEOBGL2Q='";

export function proxy(req: NextRequest) {
    const cfg = getQdbConfig();
    const { pathname } = req.nextUrl;

    // Host Header Injection guard in production
    const reqHost = (req.headers.get("host") || "").toLowerCase();
    if (cfg.isProd && reqHost && !cfg.allowedHosts.includes(reqHost)) {
        return new NextResponse("Invalid Host header", { status: 400 });
    }

    const nonce = crypto.randomBytes(16).toString("base64");
    const isDev = !cfg.isProd;
    const isApi = pathname.startsWith("/api/quickdb");

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-nonce", nonce);

    let cspHeader = "";
    if (!isApi) {
        cspHeader = [
            "default-src 'self'",
            `script-src 'self' 'nonce-${nonce}' ${THEME_INIT_HASH}${isDev ? " 'unsafe-eval'" : ""}`,
            // Browsers ignore 'unsafe-inline' whenever a nonce is listed, and the Next dev
            // overlay injects un-nonced styles, so `next dev` gets 'unsafe-inline' alone.
            process.env.NODE_ENV === "development"
                ? "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
                : `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
            "font-src 'self' https://fonts.gstatic.com data:",
            "img-src 'self' data: https:",
            "connect-src 'self' https://api.stripe.com",
            "frame-src https://checkout.stripe.com https://billing.stripe.com",
            "frame-ancestors 'none'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self' https://checkout.stripe.com",
        ].join("; ");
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
    response.headers.set("Permissions-Policy", "geolocation=(), camera=(), microphone=(self)");
    response.headers.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private",
    );
    response.headers.set("Pragma", "no-cache");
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
// sections in src/components/quickdb-docs/nav.ts and with GUIDE_AREAS in
// security-headers.mjs (which covers the paths skipped here);
// tests/quickdb-docs.test.ts and tests/security-headers.test.ts check it. Next
// needs the matcher as literal strings.
export const config = {
    matcher: [
        "/quickdb/((?!(?:get-started|connections|query|data|visualize|schema|tools|ai|mcp|reference)(?:/|$)).+)",
        "/api/quickdb/:path*",
        "/p/quickdb/((?!(?:get-started|connections|query|data|visualize|schema|tools|ai|mcp|reference)(?:/|$)).+)",
    ],
};
