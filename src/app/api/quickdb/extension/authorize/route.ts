import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { extensionAuthorizeSchema } from "@src/lib/qdb/sanitize";
import { createExtensionAuthTransaction } from "@src/lib/qdb/services/extensionAuthService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("ext_authorize", ip, 20, 60);
        if (!rate.allowed) {
            await logSecurityEvent({
                eventType: "RATE_LIMIT",
                severity: "medium",
                ipAddress: ip,
                requestPath: req.nextUrl.pathname,
            });
            return apiError(429, "RATE_LIMITED", "Too many authorization attempts.");
        }

        const rawBody = await parseJsonBody(req);
        const parsed = extensionAuthorizeSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(
                422,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid request.",
            );
        }

        const result = await createExtensionAuthTransaction({
            clientId: parsed.data.client_id,
            redirectUri: parsed.data.redirect_uri,
            codeChallenge: parsed.data.code_challenge,
            state: parsed.data.state,
        });

        return apiJson({
            authorization_url: result.authorizationUrl,
            auth_url: result.authorizationUrl,
            expires_in: result.expiresIn,
            tx_id: result.txId,
        });
    });
}
