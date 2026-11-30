import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { getBillingSummary } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const summary = await getBillingSummary(ctx.user.id);
        return apiJson(summary);
    });
}
