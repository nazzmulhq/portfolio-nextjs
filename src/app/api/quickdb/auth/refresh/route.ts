import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { refreshTokenSchema } from "@src/lib/qdb/sanitize";
import { rotateExtensionRefreshToken } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("auth_refresh", ip, 60, 60);
        if (!rate.allowed) {
            return apiError(429, "RATE_LIMITED", "Too many refresh attempts.");
        }

        const rawBody = await parseJsonBody(req);
        const parsed = refreshTokenSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", "Invalid refresh payload.");
        }

        const rotated = await rotateExtensionRefreshToken({
            rawRefreshToken: parsed.data.refresh_token,
            expectedDeviceId: parsed.data.device_id,
            ipAddress: ip,
            userAgent: req.headers.get("user-agent") || "",
        });

        if (!rotated.ok) {
            return apiError(rotated.status, rotated.code, rotated.message);
        }

        const role =
            rotated.user.roles.includes("super_admin") || rotated.user.roles.includes("admin")
                ? "admin"
                : rotated.user.roles[0] || "user";

        return apiJson({
            access_token: rotated.accessToken,
            refresh_token: rotated.refreshToken,
            token_type: "Bearer",
            expires_in: rotated.expiresIn,
            session_id: rotated.sessionId,
            device_id: rotated.deviceId,
            user: {
                id: rotated.user.id,
                email: rotated.user.email,
                name: rotated.user.name,
                designation: rotated.user.designation,
                company: rotated.user.onboardingMeta.organization || null,
                onboarding_completed: rotated.user.onboardingCompleted,
                role,
            },
        });
    });
}
