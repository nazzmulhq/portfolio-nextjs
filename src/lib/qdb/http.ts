import { NextRequest, NextResponse } from "next/server";
import { getQdbConfig } from "./config";
import { QDB_EXT_TX_COOKIE_NAME } from "./csrf";
import { ensureDatabaseReady } from "./migrations";
import { verifyCookiePayload } from "./security";

export function buildSecureCookieOptions(maxAgeSeconds: number, httpOnly = true) {
    const cfg = getQdbConfig();
    return {
        httpOnly,
        secure: cfg.isProd || cfg.siteUrl.startsWith("https://"),
        sameSite: "lax" as const,
        path: "/",
        maxAge: maxAgeSeconds,
    };
}

export function redirect303(pathOrUrl: string): NextResponse {
    const cfg = getQdbConfig();
    const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(pathOrUrl);
    const target = hasScheme ? new URL(pathOrUrl) : new URL(pathOrUrl, cfg.siteUrl);
    const res = NextResponse.redirect(target, { status: 303 });
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.headers.set("Pragma", "no-cache");
    return res;
}

export function apiJson(data: unknown, status = 200): NextResponse {
    return NextResponse.json(data, {
        status,
        headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, private",
            Pragma: "no-cache",
        },
    });
}

export function apiError(status: number, code: string, message: string): NextResponse {
    return apiJson(
        {
            error: {
                code,
                message,
            },
        },
        status,
    );
}

export function readExtAuthTxFromRequest(req: NextRequest): string | null {
    const raw = req.cookies.get(QDB_EXT_TX_COOKIE_NAME)?.value;
    const payload = verifyCookiePayload<{ tx_id?: string }>(raw);
    return typeof payload?.tx_id === "string" ? payload.tx_id : null;
}

export async function parseJsonBody(req: NextRequest): Promise<unknown> {
    try {
        return await req.json();
    } catch {
        return null;
    }
}

export async function ensureQdbReadyForRequest(): Promise<void> {
    await ensureDatabaseReady();
}
