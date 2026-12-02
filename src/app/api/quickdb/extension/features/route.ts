import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { extensionClientVersion, withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { getEffectiveEntitlements } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const entitlements = await getEffectiveEntitlements(ctx.user.id, ctx.deviceId, extensionClientVersion(req));
        return apiJson({
            plan: entitlements.subscription.plan,
            status: entitlements.subscription.status,
            features: entitlements.features,
        });
    });
}
