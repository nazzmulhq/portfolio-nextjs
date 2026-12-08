import { getQdbConfig } from "../config";
import { randomToken, sha256Base64Url } from "../crypto";
import { recordLoginHistory, resolveOrCreateOAuthUser } from "./userService";
import type { SafeUserDto } from "./types";

export interface OAuthStartPayload {
    authUrl: string;
    state: string;
    nonce: string;
    codeVerifier: string;
    isDevSimulated: boolean;
}

export function buildOAuthStart(provider: "google" | "github"): OAuthStartPayload {
    const cfg = getQdbConfig();
    const state = randomToken(24);
    const nonce = randomToken(24);
    const codeVerifier = randomToken(48);
    const codeChallenge = sha256Base64Url(codeVerifier);
    const redirectUri = `${cfg.siteUrl}/api/quickdb/auth/${provider}/callback`;

    if (provider === "google") {
        if (cfg.googleClientId && cfg.googleClientSecret) {
            const params = new URLSearchParams({
                client_id: cfg.googleClientId,
                redirect_uri: redirectUri,
                response_type: "code",
                scope: "openid email profile",
                state,
                nonce,
                code_challenge: codeChallenge,
                code_challenge_method: "S256",
                prompt: "select_account",
            });
            return {
                authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
                state,
                nonce,
                codeVerifier,
                isDevSimulated: false,
            };
        }
        if (cfg.allowDevAuth) {
            return {
                authUrl: `${cfg.siteUrl}/quickdb/auth/dev-oauth?provider=google&state=${encodeURIComponent(state)}`,
                state,
                nonce,
                codeVerifier,
                isDevSimulated: true,
            };
        }
        throw new Error("Google OAuth is not configured.");
    }

    if (cfg.githubClientId && cfg.githubClientSecret) {
        const params = new URLSearchParams({
            client_id: cfg.githubClientId,
            redirect_uri: redirectUri,
            scope: "read:user user:email",
            state,
        });
        return {
            authUrl: `https://github.com/login/oauth/authorize?${params.toString()}`,
            state,
            nonce,
            codeVerifier,
            isDevSimulated: false,
        };
    }

    if (cfg.allowDevAuth) {
        return {
            authUrl: `${cfg.siteUrl}/quickdb/auth/dev-oauth?provider=github&state=${encodeURIComponent(state)}`,
            state,
            nonce,
            codeVerifier,
            isDevSimulated: true,
        };
    }
    throw new Error("GitHub OAuth is not configured.");
}

export async function completeGoogleOAuth(input: {
    code: string;
    codeVerifier: string;
    expectedNonce: string;
    ipAddress: string;
    userAgent: string;
    surface: "web" | "vscode";
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const cfg = getQdbConfig();
    const redirectUri = `${cfg.siteUrl}/api/quickdb/auth/google/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            client_id: cfg.googleClientId,
            client_secret: cfg.googleClientSecret,
            code: input.code,
            code_verifier: input.codeVerifier,
            grant_type: "authorization_code",
            redirect_uri: redirectUri,
        }),
    });
    if (!tokenRes.ok) {
        throw new Error("Google token exchange failed.");
    }
    const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        id_token?: string;
    };
    if (!tokenJson.access_token) {
        throw new Error("Missing Google access token.");
    }

    // Verify ID token nonce when id_token is returned
    if (tokenJson.id_token) {
        const parts = tokenJson.id_token.split(".");
        if (parts.length === 3) {
            const payload = JSON.parse(
                Buffer.from(parts[1], "base64url").toString("utf8"),
            ) as { nonce?: string; email_verified?: boolean };
            if (payload.nonce && payload.nonce !== input.expectedNonce) {
                throw new Error("Google OIDC nonce mismatch.");
            }
        }
    }

    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
        throw new Error("Failed to fetch Google userinfo.");
    }
    const profile = (await userRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
    };
    if (!profile.sub || !profile.email || !profile.email_verified) {
        throw new Error("Google account must have a verified email.");
    }

    const res = await resolveOrCreateOAuthUser({
        provider: "google",
        providerUserId: profile.sub,
        verifiedEmail: profile.email,
        displayName: profile.name,
        avatarUrl: profile.picture,
    });

    await recordLoginHistory({
        userId: res.user.id,
        email: res.user.email,
        provider: "google",
        surface: input.surface,
        status: res.user.isActive ? "success" : "suspended",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
    });

    return res;
}

export async function completeGitHubOAuth(input: {
    code: string;
    ipAddress: string;
    userAgent: string;
    surface: "web" | "vscode";
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const cfg = getQdbConfig();
    const redirectUri = `${cfg.siteUrl}/api/quickdb/auth/github/callback`;

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
            client_id: cfg.githubClientId,
            client_secret: cfg.githubClientSecret,
            code: input.code,
            redirect_uri: redirectUri,
        }),
    });
    if (!tokenRes.ok) {
        throw new Error("GitHub token exchange failed.");
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
        throw new Error("Missing GitHub access token.");
    }

    const ghHeaders = {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "QuickDB-Platform",
    };

    const [userRes, emailsRes] = await Promise.all([
        fetch("https://api.github.com/user", { headers: ghHeaders }),
        fetch("https://api.github.com/user/emails", { headers: ghHeaders }),
    ]);

    if (!userRes.ok || !emailsRes.ok) {
        throw new Error("Failed to fetch GitHub profile or verified emails.");
    }

    const ghUser = (await userRes.json()) as {
        id?: number;
        name?: string;
        login?: string;
        avatar_url?: string;
    };
    const ghEmails = (await emailsRes.json()) as {
        email: string;
        primary: boolean;
        verified: boolean;
    }[];

    const primaryVerified =
        ghEmails.find(e => e.primary && e.verified) || ghEmails.find(e => e.verified);
    if (!ghUser.id || !primaryVerified?.email) {
        throw new Error("GitHub account has no verified email address.");
    }

    const res = await resolveOrCreateOAuthUser({
        provider: "github",
        providerUserId: String(ghUser.id),
        verifiedEmail: primaryVerified.email,
        displayName: ghUser.name || ghUser.login || null,
        avatarUrl: ghUser.avatar_url,
    });

    await recordLoginHistory({
        userId: res.user.id,
        email: res.user.email,
        provider: "github",
        surface: input.surface,
        status: res.user.isActive ? "success" : "suspended",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
    });

    return res;
}

export async function completeDevSimulatedOAuth(input: {
    provider: "google" | "github";
    email: string;
    name: string;
    ipAddress: string;
    userAgent: string;
    surface: "web" | "vscode";
}): Promise<{ user: SafeUserDto; isNew: boolean }> {
    const cfg = getQdbConfig();
    if (!cfg.allowDevAuth) {
        throw new Error("Dev OAuth simulator is disabled.");
    }
    const cleanEmail = input.email.trim().toLowerCase();
    const res = await resolveOrCreateOAuthUser({
        provider: input.provider,
        providerUserId: `dev_${input.provider}_${cleanEmail}`,
        verifiedEmail: cleanEmail,
        displayName: input.name,
    });

    await recordLoginHistory({
        userId: res.user.id,
        email: res.user.email,
        provider: `${input.provider}_dev`,
        surface: input.surface,
        status: res.user.isActive ? "success" : "suspended",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
    });

    return res;
}
