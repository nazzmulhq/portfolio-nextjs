import { NextRequest } from "next/server";
import { apiError, parseJsonBody } from "@src/lib/qdb/http";
import { enforceRateLimit, extractClientIp } from "@src/lib/qdb/rateLimit";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { extensionUninstallSchema } from "@src/lib/qdb/sanitize";
import { recordExtensionUninstall } from "@src/lib/qdb/services/sessionService";
import { isUninstallToken } from "@src/lib/qdb/uninstallToken";

export const dynamic = "force-dynamic";

// Sent once by the VS Code extension's uninstall hook, which has no session:
// the device's uninstall token (from its last lease) is the proof.
export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const ip = extractClientIp(req);
        const rate = await enforceRateLimit("extension_uninstall", ip, 20, 3600);
        if (!rate.allowed) {
            return apiError(429, "RATE_LIMITED", "Too many requests.");
        }
        const parsed = extensionUninstallSchema.safeParse(await parseJsonBody(req));
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", "Invalid uninstall notice.");
        }
        if (!isUninstallToken(parsed.data.device_id, parsed.data.token)) {
            return apiError(403, "INVALID_TOKEN", "Invalid uninstall notice.");
        }
        await recordExtensionUninstall({
            deviceId: parsed.data.device_id,
            clientVersion: parsed.data.client_version ?? null,
            ipAddress: ip,
        });
        return new Response(null, { status: 204 });
    });
}
