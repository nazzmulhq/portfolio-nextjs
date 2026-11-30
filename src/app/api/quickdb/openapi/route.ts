import { quickdbOpenApi } from "@src/lib/qdb/openapi";

export const dynamic = "force-static";

export function GET() {
    return Response.json(quickdbOpenApi);
}
