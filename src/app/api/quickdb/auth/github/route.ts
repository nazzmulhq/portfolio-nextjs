import { NextRequest } from "next/server";
import { startOAuthRedirect } from "@src/lib/qdb/routers/oauthFlow";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return startOAuthRedirect(req, "github");
}
