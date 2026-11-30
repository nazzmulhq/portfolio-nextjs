import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { getUserUsageSummary } from "@src/lib/qdb/services/entitlementService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const summary = await getUserUsageSummary(ctx.user.id);
        return apiJson(summary);
    });
}
