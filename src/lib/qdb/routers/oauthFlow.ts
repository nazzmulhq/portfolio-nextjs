import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqualStr } from "../crypto";
import { QDB_OAUTH_STATE_COOKIE_NAME } from "../csrf";
import {
    buildSecureCookieOptions,
    ensureQdbReadyForRequest,
    readExtAuthTxFromRequest,
    redirect303,
} from "../http";
import { qdbLogger } from "../logger";
import { signCookiePayload, verifyCookiePayload } from "../security";
import { buildOAuthStart } from "../services/oauthService";
import { getPlatformPolicy, SignupBlockedError } from "../services/platformPolicyService";
import type { SafeUserDto } from "../services/types";
import { finalizeWebAuthenticationRedirect, parseLoginIntent, type WebLoginIntent } from "./webAuthHelper";

export type OAuthProvider = "google" | "github";

export type SavedOAuthState = {
    provider?: string;
    state?: string;
    nonce?: string;
    code_verifier?: string;
    intent?: string;
};

function loginPageFor(intent: WebLoginIntent): string {
    return intent === "admin" ? "/quickdb/admin/login" : "/quickdb/login";
}

export function readSavedOAuthState(req: NextRequest): SavedOAuthState | null {
    return verifyCookiePayload<SavedOAuthState>(req.cookies.get(QDB_OAUTH_STATE_COOKIE_NAME)?.value);
}

export async function startOAuthRedirect(req: NextRequest, provider: OAuthProvider) {
    await ensureQdbReadyForRequest();
    const intent = parseLoginIntent(req.nextUrl.searchParams.get("intent"));
    const policy = await getPlatformPolicy();
    // Method toggles apply to member sign-in; admin sign-in stays available.
    if (intent === "member" && !policy.loginMethods[provider]) {
        return redirect303(`${loginPageFor(intent)}?error=method_disabled`);
    }

    try {
        const start = buildOAuthStart(provider);
        const stateCookie = signCookiePayload(
            {
                provider,
                state: start.state,
                nonce: start.nonce,
                code_verifier: start.codeVerifier,
                intent,
            },
            600,
        );
        const res = redirect303(start.authUrl);
        res.cookies.set(QDB_OAUTH_STATE_COOKIE_NAME, stateCookie, buildSecureCookieOptions(600, true));
        return res;
    } catch {
        return redirect303(`${loginPageFor(intent)}?error=oauth_unavailable`);
    }
}

/**
 * Shared tail of every OAuth-style callback: verifies state, resolves the
 * account, and hands off to the common post-login redirect.
 */
export async function completeOAuthRedirect(input: {
    req: NextRequest;
    provider: OAuthProvider;
    returnedState: string;
    hasCode: boolean;
    resolveUser: (saved: SavedOAuthState, surface: "web" | "vscode") => Promise<{ user: SafeUserDto }>;
}): Promise<NextResponse> {
    await ensureQdbReadyForRequest();
    const saved = readSavedOAuthState(input.req);
    const intent = parseLoginIntent(saved?.intent);
    const loginPage = loginPageFor(intent);

    if (
        !saved ||
        saved.provider !== input.provider ||
        !saved.state ||
        !input.hasCode ||
        !timingSafeEqualStr(input.returnedState, saved.state)
    ) {
        return redirect303(`${loginPage}?error=oauth_state_invalid`);
    }

    const extAuthTxId = intent === "member" ? readExtAuthTxFromRequest(input.req) : null;
    try {
        const result = await input.resolveUser(saved, extAuthTxId ? "vscode" : "web");
        const res = await finalizeWebAuthenticationRedirect({
            req: input.req,
            user: result.user,
            extAuthTxId,
            intent,
        });
        res.cookies.set(QDB_OAUTH_STATE_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
        return res;
    } catch (error) {
        if (error instanceof SignupBlockedError) {
            return redirect303(`${loginPage}?error=${error.reason}`);
        }
        qdbLogger.error("oauth_callback_failed", {
            provider: input.provider,
            message: error instanceof Error ? error.message : String(error),
        });
        return redirect303(`${loginPage}?error=oauth_failed`);
    }
}
