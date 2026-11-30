import { NextRequest } from "next/server";
import { apiError, apiJson } from "@src/lib/qdb/http";
import { withPublicApi } from "@src/lib/qdb/routers/apiHelpers";
import { processStripeWebhook } from "@src/lib/qdb/services/stripeService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPublicApi(req, async () => {
        const rawBody = await req.text();
        const sig = req.headers.get("stripe-signature");
        const outcome = await processStripeWebhook({
            rawBody,
            signatureHeader: sig,
        });

        if (!outcome.ok) {
            return apiError(outcome.status, "WEBHOOK_REJECTED", outcome.message);
        }
        return apiJson({ received: true, message: outcome.message });
    });
}
