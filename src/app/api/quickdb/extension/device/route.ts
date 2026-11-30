import { NextRequest } from "next/server";
import { queryOne } from "@src/lib/qdb/db";
import { apiError, apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const device = await queryOne<{
            id: string;
            device_name: string;
            platform: string;
            extension_version: string;
            is_active: number | boolean;
            last_seen_at: Date | string;
            created_at: Date | string;
        }>(
            `SELECT id, device_name, platform, extension_version, is_active, last_seen_at, created_at
             FROM extension_devices
             WHERE id = ? AND user_id = ?`,
            [ctx.deviceId, ctx.user.id],
        );
        if (!device) {
            return apiError(404, "DEVICE_NOT_FOUND", "Device record not found.");
        }
        return apiJson({
            id: device.id,
            device_name: device.device_name,
            platform: device.platform,
            extension_version: device.extension_version,
            is_active: toBool(device.is_active),
            last_seen_at: device.last_seen_at,
            created_at: device.created_at,
        });
    });
}
