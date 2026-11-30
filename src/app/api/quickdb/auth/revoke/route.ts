import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { authRevokeSchema } from "@src/lib/qdb/sanitize";
import { revokeByRefreshToken } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("auth_revoke", ip, 30, 60);
        if (!rate.allowed) {
            return apiError(429, "RATE_LIMITED", "Too many revocation requests.");
        }

        const rawBody = await parseJsonBody(req);
        const parsed = authRevokeSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", "Invalid revocation payload.");
        }

        const revoked = await revokeByRefreshToken(parsed.data.refresh_token);
        return apiJson({ ok: true, revoked });
    });
}
