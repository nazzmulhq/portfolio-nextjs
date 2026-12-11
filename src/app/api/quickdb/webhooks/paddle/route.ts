import { NextRequest } from "next/server";
import { apiError, apiJson } from "@src/lib/qdb/http";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { processPaddleWebhook } from "@src/lib/qdb/services/paddleService";

export const dynamic = "force-dynamic";

/** Paddle's notification destination: signed with Paddle-Signature over the raw body. */
export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const rawBody = await req.text();
        const outcome = await processPaddleWebhook({
            rawBody,
            signatureHeader: req.headers.get("paddle-signature"),
        });
        if (!outcome.ok) {
            return apiError(outcome.status, "WEBHOOK_REJECTED", outcome.message);
        }
        return apiJson({ received: true, message: outcome.message });
    });
}
