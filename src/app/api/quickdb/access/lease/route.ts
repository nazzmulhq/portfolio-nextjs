import { NextRequest } from "next/server";
import { locateRequest } from "@src/lib/qdb/geoip";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { extractClientIp } from "@src/lib/qdb/rateLimit";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { accessLeaseSchema } from "@src/lib/qdb/sanitize";
import { issueClientLease } from "@src/lib/qdb/services/accessPolicyService";
import { uninstallTokenFor } from "@src/lib/qdb/uninstallToken";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const rawBody = await parseJsonBody(req);
        const parsed = accessLeaseSchema.safeParse(rawBody);
        if (!parsed.success) {
            return apiError(
                422,
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message || "Invalid lease request.",
            );
        }

        // Renewed about every two minutes while the app is open, so the device's
        // place here is the member's current location on the admin pages.
        const ip = extractClientIp(req);
        const geo = await locateRequest(req.headers, ip).catch(() => ({ country: null, region: null, city: null }));
        const result = await issueClientLease({
            ctx,
            nonce: parsed.data.nonce,
            clientVersion: parsed.data.client_version,
            client: parsed.data.client,
            location: { ip, ...geo },
        });

        if (!result.ok) {
            return apiError(result.status, result.code, result.message);
        }

        return apiJson({
            lease: result.lease,
            expires_in: result.expires_in,
            expires_at: result.expires_at,
            server_time: result.server_time,
            plan: result.plan,
            status: result.status,
            features: result.features,
            // Kept on disk by the VS Code extension for its uninstall hook
            // (uninstallToken.ts); the desktop app has no such hook.
            ...(parsed.data.client === "desktop" ? {} : { uninstall_token: uninstallTokenFor(ctx.deviceId) }),
        });
    });
}
