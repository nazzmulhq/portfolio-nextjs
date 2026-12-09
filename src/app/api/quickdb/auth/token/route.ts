import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { clientAuthTokenSchema } from "@src/lib/qdb/sanitize";
import { exchangeExtensionAuthCode } from "@src/lib/qdb/services/extensionAuthService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("auth_token_exchange", ip, 30, 60);
        if (!rate.allowed) {
            await logSecurityEvent({
                eventType: "RATE_LIMIT",
                severity: "medium",
                ipAddress: ip,
                requestPath: req.nextUrl.pathname,
            });
            return apiError(429, "RATE_LIMITED", "Too many token exchange attempts.");
        }

        const rawBody = await parseJsonBody(req);
        const parsed = clientAuthTokenSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(
                422,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid token exchange payload.",
            );
        }

        const d = parsed.data;
        const result = await exchangeExtensionAuthCode({
            code: d.code,
            redirectUri: d.redirect_uri,
            codeVerifier: d.code_verifier,
            deviceName: d.device?.name || d.device?.editor || "QuickDB Client",
            platform: d.device?.os || "unknown",
            extensionVersion: d.device?.version || "1.0.0",
            deviceFingerprint: d.device?.install_id,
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
