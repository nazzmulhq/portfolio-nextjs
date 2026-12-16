import { NextRequest } from "next/server";
import { locateRequest } from "@src/lib/qdb/geoip";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp } from "@src/lib/qdb/rateLimit";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { usageEventsSchema } from "@src/lib/qdb/sanitize";
import { recordUsageBatch } from "@src/lib/qdb/services/usageService";

export const dynamic = "force-dynamic";

// 200 events of ~120 bytes each, with room to spare.
const MAX_BODY_BYTES = 64 * 1024;

/**
 * Feature usage from the extension and desktop app (usage.ts). Answers 202
 * with `tracking: false` when the admin has switched collection off, so the
 * client stops sending until the policy says otherwise.
 */
export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const length = Number(req.headers.get("content-length") || 0);
        if (length > MAX_BODY_BYTES) {
            return apiError(413, "PAYLOAD_TOO_LARGE", "Too many usage events in one batch.");
        }
        const limit = await enforceRateLimit("usage_events", ctx.user.id, 120, 3600);
        if (!limit.allowed) {
            return apiError(429, "RATE_LIMITED", "Too many usage batches. Try again later.");
        }
        const parsed = usageEventsSchema.safeParse(await parseJsonBody(req));
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid usage batch.");
        }
        const geo = await locateRequest(req.headers, extractClientIp(req));
        const result = await recordUsageBatch({ ctx, batch: parsed.data, geo });
        return apiJson({ tracking: result.tracking, accepted: result.accepted }, 202);
    });
}
