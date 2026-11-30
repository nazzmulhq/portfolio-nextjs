import { pingDb } from "@src/lib/qdb/db";
import { apiJson } from "@src/lib/qdb/http";

export const dynamic = "force-dynamic";

export async function GET() {
    const dbOk = await pingDb();
    return apiJson(
        {
            ok: dbOk,
            status: dbOk ? "ok" : "degraded",
            service: "quickdb-api",
            version: "2.0.0",
            database: dbOk ? "connected" : "unavailable",
            server_time: Math.floor(Date.now() / 1000),
        },
        dbOk ? 200 : 503,
    );
}
