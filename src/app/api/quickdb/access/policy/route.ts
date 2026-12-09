import { NextRequest } from "next/server";
import { apiJson } from "@src/lib/qdb/http";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { getAccessPolicy } from "@src/lib/qdb/services/accessPolicyService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    return withPublicApi(req, async () => {
        return apiJson(await getAccessPolicy());
    });
}
