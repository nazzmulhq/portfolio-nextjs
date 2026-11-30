import { NextRequest } from "next/server";
import { executeSql } from "@src/lib/qdb/db";
import { apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { signEntitlementLease } from "@src/lib/qdb/security";
import { getEffectiveEntitlements } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        await executeSql(
            `UPDATE extension_devices SET last_seen_at = UTC_TIMESTAMP(6) WHERE id = ? AND user_id = ?`,
            [ctx.deviceId, ctx.user.id],
        );

        const raw = (await parseJsonBody(req)) as { nonce?: unknown } | null;
        const nonce = typeof raw?.nonce === "string" ? raw.nonce.slice(0, 64) : undefined;
        const entitlements = await getEffectiveEntitlements(ctx.user.id, ctx.deviceId);

        const signed = signEntitlementLease({
            userId: ctx.user.id,
            deviceId: ctx.deviceId,
            plan: entitlements.subscription.plan,
            status: entitlements.subscription.status,
            nonce,
            ttlSeconds: 120,
        });

        return apiJson({
            ok: true,
            lease: signed.lease,
            expires_at: signed.expiresAt,
            subscription: entitlements.subscription,
            device_active: entitlements.device.active,
        });
    });
}
