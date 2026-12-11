import type { NextResponse } from "next/server";
import { buildSecureCookieOptions } from "./http";
import { planCodeSchema } from "./sanitize";
import { signCookiePayload, verifyCookiePayload } from "./security";

/**
 * A plan picked on the public plans page (`/quickdb/billing`) by someone who
 * still has to sign in. It rides in a signed, short-lived cookie through
 * sign-in (Google, GitHub or the emailed link: all end in
 * `finalizeWebAuthenticationRedirect`) and onboarding
 * (`completedOnboardingRedirect`), which then open Plan & billing with that
 * plan selected and its checkout open, and clear the cookie. It holds a plan
 * code only; the billing page checks again that the plan is still on sale.
 */
export const QDB_PLAN_PICK_COOKIE_NAME = "qdb_plan_pick";

/** Long enough for an emailed sign-in link and onboarding, short enough not to surprise a later sign-in. */
const PLAN_PICK_TTL_SECONDS = 30 * 60;

/** The picked plan's code, or null when there is none (or it expired or was tampered with). */
export function readPlanPick(raw: string | undefined): string | null {
    const payload = verifyCookiePayload<{ plan?: unknown }>(raw);
    const parsed = planCodeSchema.safeParse(typeof payload?.plan === "string" ? payload.plan : "");
    return parsed.success ? parsed.data : null;
}

export function setPlanPick(res: NextResponse, code: string): NextResponse {
    res.cookies.set(
        QDB_PLAN_PICK_COOKIE_NAME,
        signCookiePayload({ plan: code }, PLAN_PICK_TTL_SECONDS),
        buildSecureCookieOptions(PLAN_PICK_TTL_SECONDS, true),
    );
    return res;
}

export function clearPlanPick(res: NextResponse): NextResponse {
    res.cookies.set(QDB_PLAN_PICK_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
    return res;
}
