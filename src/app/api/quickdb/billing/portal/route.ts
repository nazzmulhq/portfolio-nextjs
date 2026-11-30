import { NextRequest } from "next/server";
import { getQdbConfig } from "@src/lib/qdb/config";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { createBillingPortalUrl } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const cfg = getQdbConfig();
        const res = await createBillingPortalUrl({
            userId: ctx.user.id,
            returnUrl: `${cfg.siteUrl}/quickdb/admin/settings/billing`,
        });
        return apiJson(res);
    });
}
