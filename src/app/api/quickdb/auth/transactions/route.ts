import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { clientTransactionSchema } from "@src/lib/qdb/sanitize";
import { createExtensionAuthTransaction } from "@src/lib/qdb/services/extensionAuthService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("auth_transactions", ip, 25, 60);
        if (!rate.allowed) {
            await logSecurityEvent({
                eventType: "RATE_LIMIT",
                severity: "medium",
                ipAddress: ip,
                requestPath: req.nextUrl.pathname,
            });
            return apiError(429, "RATE_LIMITED", "Too many sign-in transaction attempts.");
        }

        const rawBody = await parseJsonBody(req);
        const parsed = clientTransactionSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(
                422,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid sign-in transaction payload.",
            );
        }

        const d = parsed.data;
        const clientId = d.client?.kind ? `quickdb-${d.client.kind}` : "quickdb-client";

        const result = await createExtensionAuthTransaction({
            clientId,
            redirectUri: d.redirect_uri,
            codeChallenge: d.code_challenge,
            state: d.state,
            allowClientTransactionUris: true,
        });

        return apiJson({
            tx_id: result.txId,
            authorization_url: result.authorizationUrl,
            expires_in: result.expiresIn,
        });
    });
}
