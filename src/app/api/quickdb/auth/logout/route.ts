import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { revokeCurrentExtensionSession } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        await revokeCurrentExtensionSession(ctx);
        return apiJson({ ok: true, revoked: "current_session" });
    });
}
