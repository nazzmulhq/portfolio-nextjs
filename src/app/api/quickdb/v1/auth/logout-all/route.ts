import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { revokeAllUserSessions } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        await revokeAllUserSessions(ctx.user.id);
        return apiJson({ ok: true, revoked: "all_sessions" });
    });
}
