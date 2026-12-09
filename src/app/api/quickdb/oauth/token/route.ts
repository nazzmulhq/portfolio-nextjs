import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { oauthTokenExchangeSchema } from "@src/lib/qdb/sanitize";
import { exchangeExtensionAuthCode } from "@src/lib/qdb/services/extensionAuthService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("oauth_token_exchange", ip, 30, 60);
        if (!rate.allowed) {
            await logSecurityEvent({
                eventType: "RATE_LIMIT",
                severity: "medium",
                ipAddress: ip,
                requestPath: req.nextUrl.pathname,
            });
            return apiError(429, "RATE_LIMITED", "Too many token exchange requests.");
        }

        const rawBody = await parseJsonBody(req);
        const parsed = oauthTokenExchangeSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(
                422,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid payload.",
            );
        }

        const d = parsed.data;
        const result = await exchangeExtensionAuthCode({
            clientId: d.client_id,
            code: d.code,
            redirectUri: d.redirect_uri,
            codeVerifier: d.code_verifier,
            deviceName: d.device?.name || d.device_name,
            platform: d.device?.os || d.platform,
            extensionVersion: d.device?.version || d.extension_version,
            deviceFingerprint: d.device?.install_id || d.device_fingerprint,
            ipAddress: ip,
            userAgent: req.headers.get("user-agent") || "",
        });

        if (!result.ok) {
            return apiError(result.status, result.code, result.message);
        }

        const role =
            result.user.roles.includes("super_admin") || result.user.roles.includes("admin")
                ? "admin"
                : result.user.roles[0] || "user";

        return apiJson({
            access_token: result.accessToken,
            refresh_token: result.refreshToken,
            token_type: "Bearer",
            expires_in: result.expiresIn,
            session_id: result.sessionId,
            device_id: result.deviceId,
            user: {
                id: result.user.id,
                email: result.user.email,
                name: result.user.name,
                designation: result.user.designation,
                company: result.user.onboardingMeta.organization || null,
                onboarding_completed: result.user.onboardingCompleted,
                role,
            },
        });
    });
}
