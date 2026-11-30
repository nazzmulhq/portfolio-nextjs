import { NextRequest } from "next/server";
import { getQdbConfig } from "./config";
import { hmacSha256Hex, randomToken, timingSafeEqualStr } from "./crypto";

export const QDB_CSRF_COOKIE_NAME = "qdb_csrf";
export const QDB_SESSION_COOKIE_NAME = "qdb_web_session";
export const QDB_EXT_TX_COOKIE_NAME = "qdb_ext_auth_tx";
export const QDB_OAUTH_STATE_COOKIE_NAME = "qdb_oauth_state";

export function generateCsrfToken(): string {
    return randomToken(32);
}

export function signCsrfToken(rawToken: string): string {
    const cfg = getQdbConfig();
    const sig = hmacSha256Hex(cfg.cookieSigningSecret, `csrf:${rawToken}`);
    return `${rawToken}.${sig}`;
}

export function extractVerifiedCsrfCookie(cookieValue: string | undefined): string | null {
    if (!cookieValue) return null;
    const dotIdx = cookieValue.lastIndexOf(".");
    if (dotIdx <= 0) return null;
    const raw = cookieValue.slice(0, dotIdx);
    const sig = cookieValue.slice(dotIdx + 1);
    const cfg = getQdbConfig();
    const expected = hmacSha256Hex(cfg.cookieSigningSecret, `csrf:${raw}`);
    if (!timingSafeEqualStr(sig, expected)) return null;
    return raw;
}

export function verifyOriginHeader(req: NextRequest): boolean {
    const cfg = getQdbConfig();
    const origin = req.headers.get("origin");
    const referer = req.headers.get("referer");

    const allowedHosts = new Set(cfg.allowedHosts);
    const reqHost = (req.headers.get("host") || "").toLowerCase();
    if (!cfg.isProd && reqHost) {
        allowedHosts.add(reqHost);
    }

    if (origin) {
        try {
            const originHost = new URL(origin).host.toLowerCase();
            return allowedHosts.has(originHost);
        } catch {
            return false;
        }
    }
    if (referer) {
        try {
            const refHost = new URL(referer).host.toLowerCase();
            return allowedHosts.has(refHost);
        } catch {
            return false;
        }
    }
    // Same-origin browser form submissions normally carry Origin or Referer.
    // Only allow missing Origin/Referer in non-prod test clients if cookie CSRF matches.
    return !cfg.isProd;
}

export function verifyWebFormCsrf(options: {
    req: NextRequest;
    submittedToken: string | null | undefined;
    sessionCsrfToken?: string | null;
}): { ok: boolean; reason?: string } {
    const { req, submittedToken, sessionCsrfToken } = options;

    if (!verifyOriginHeader(req)) {
        return { ok: false, reason: "origin_mismatch" };
    }
    if (!submittedToken || typeof submittedToken !== "string") {
        return { ok: false, reason: "missing_csrf_token" };
    }

    if (sessionCsrfToken) {
        if (!timingSafeEqualStr(submittedToken, sessionCsrfToken)) {
            return { ok: false, reason: "session_csrf_mismatch" };
        }
        return { ok: true };
    }

    const cookieVal = req.cookies.get(QDB_CSRF_COOKIE_NAME)?.value;
    const verifiedCookieToken = extractVerifiedCsrfCookie(cookieVal);
    if (!verifiedCookieToken || !timingSafeEqualStr(submittedToken, verifiedCookieToken)) {
        return { ok: false, reason: "cookie_csrf_mismatch" };
    }
    return { ok: true };
}
