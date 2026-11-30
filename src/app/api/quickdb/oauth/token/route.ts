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
            return apiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid payload.");
        }

        const result = await exchangeExtensionAuthCode({
            clientId: parsed.data.client_id,
            code: parsed.data.code,
            redirectUri: parsed.data.redirect_uri,
            codeVerifier: parsed.data.code_verifier,
            deviceName: parsed.data.device_name,
            platform: parsed.data.platform,
            extensionVersion: parsed.data.extension_version,
            deviceFingerprint: parsed.data.device_fingerprint,
            ipAddress: ip,
            userAgent: req.headers.get("user-agent") || "",
        });

        if (!result.ok) {
            return apiError(result.status, result.code, result.message);
        }

        return apiJson({
            access_token: result.accessToken,
            refresh_token: result.refreshToken,
            token_type: "Bearer",
            expires_in: result.expiresIn,
            device_id: result.deviceId,
            user: {
                id: result.user.id,
                email: result.user.email,
                name: result.user.name,
                designation: result.user.designation,
                onboarding_completed: result.user.onboardingCompleted,
            },
        });
    });
}
