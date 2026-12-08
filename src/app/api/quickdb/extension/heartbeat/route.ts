import { NextRequest } from "next/server";
import { apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { authRepository } from "@src/lib/qdb/repositories";
import { extensionClientVersion, withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { signEntitlementLease } from "@src/lib/qdb/security";
import { getEffectiveEntitlements } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        await authRepository.touchDeviceLastSeen(ctx.deviceId, ctx.user.id);

        const raw = (await parseJsonBody(req)) as {
            nonce?: unknown;
            client_version?: unknown;
        } | null;
        const nonce = typeof raw?.nonce === "string" ? raw.nonce.slice(0, 64) : undefined;
        const clientVersion =
            typeof raw?.client_version === "string" && raw.client_version.length <= 64
                ? raw.client_version.trim()
                : extensionClientVersion(req);
        const entitlements = await getEffectiveEntitlements(ctx.user.id, ctx.deviceId, clientVersion);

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
