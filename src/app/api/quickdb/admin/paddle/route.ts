import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { ADMIN_PLANS, withFlash } from "@src/lib/qdb/portalPaths";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { getPlanForAdmin } from "@src/lib/qdb/services/planCatalogService";
import {
    createPaddlePriceForPlan,
    ensurePaddleWebhook,
    setPaddlePaymentLink,
} from "@src/lib/qdb/services/paddleSetupService";
import { paddleReady } from "@src/lib/qdb/services/paddleService";

export const dynamic = "force-dynamic";

const BACK = `${ADMIN_PLANS}?panel=payments`;

/**
 * Paddle setup steps from admin Plans → Paddle setup: point the default
 * payment link at the checkout page (action=payment_link), create or repair
 * the notification destination (webhook), or create a plan's Paddle price
 * (price, with plan_id).
 */
export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.settings.manage", errorRedirectBase: BACK },
        async ({ session, form, ipAddress }) => {
            if (!paddleReady()) {
                return redirect303(withFlash(BACK, "error", "Add the Paddle API key and client-side token first."));
            }
            const actor = { actorUserId: session.user.id, ipAddress };
            switch (form.action) {
                case "payment_link": {
                    const r = await setPaddlePaymentLink(actor);
                    return redirect303(withFlash(BACK, r.ok ? "ok" : "error", r.ok ? "paddle_link_set" : r.message));
                }
                case "webhook": {
                    const r = await ensurePaddleWebhook(actor);
                    if (!r.ok) return redirect303(withFlash(BACK, "error", r.message));
                    return redirect303(withFlash(BACK, "ok", r.created ? "paddle_webhook_created" : "paddle_webhook_updated"));
                }
                case "price": {
                    const plan = await getPlanForAdmin(form.plan_id ?? "");
                    if (!plan) return redirect303(withFlash(BACK, "error", "That plan no longer exists."));
                    const r = await createPaddlePriceForPlan({ ...actor, plan });
                    return redirect303(withFlash(BACK, r.ok ? "ok" : "error", r.ok ? "paddle_price_created" : r.message));
                }
                default:
                    return redirect303(BACK);
            }
        },
    );
}
