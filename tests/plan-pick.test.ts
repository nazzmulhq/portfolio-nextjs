import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest, NextResponse } from "next/server";
import { signCookiePayload } from "../src/lib/qdb/security";
import {
    clearPlanPick,
    QDB_PLAN_PICK_COOKIE_NAME,
    readPlanPick,
    setPlanPick,
} from "../src/lib/qdb/planPick";
import { billingPathForPlan } from "../src/lib/qdb/portalPaths";
import { completedOnboardingRedirect } from "../src/lib/qdb/routers/onboardingRedirect";
import type { WebSessionContext } from "../src/lib/qdb/services/types";

// A plan picked on the public plans page survives sign-in in a signed cookie,
// then opens Plan & billing with that plan's checkout (planPick.ts).
describe("Plan picked before sign-in", () => {
    it("round-trips a plan code through the signed cookie and rejects tampering", () => {
        const res = setPlanPick(NextResponse.next(), "pro");
        const value = res.cookies.get(QDB_PLAN_PICK_COOKIE_NAME)?.value;
        assert.ok(value);
        assert.equal(readPlanPick(value), "pro");
        assert.equal(res.cookies.get(QDB_PLAN_PICK_COOKIE_NAME)?.sameSite, "lax", "must survive the OAuth and email-link round trips");

        const [body, sig] = [value.slice(0, value.lastIndexOf(".")), value.slice(value.lastIndexOf(".") + 1)];
        const forged = `${Buffer.from(JSON.stringify({ plan: "enterprise", exp: 4102444800 })).toString("base64url")}.${sig}`;
        assert.equal(readPlanPick(forged), null);
        assert.equal(readPlanPick(`${body}.00`), null);
        assert.equal(readPlanPick(undefined), null);
        // Signed, but not a plan code.
        assert.equal(readPlanPick(signCookiePayload({ plan: "../admin" }, 60)), null);
        // Expired.
        assert.equal(readPlanPick(signCookiePayload({ plan: "pro" }, -1)), null);

        const cleared = clearPlanPick(NextResponse.next()).cookies.get(QDB_PLAN_PICK_COOKIE_NAME);
        assert.equal(cleared?.value, "");
        assert.equal(cleared?.maxAge, 0);
    });

    it("finishing onboarding opens the picked plan's checkout, unless the member just chose one", () => {
        const pick = setPlanPick(NextResponse.next(), "team_pro").cookies.get(QDB_PLAN_PICK_COOKIE_NAME)?.value ?? "";
        const req = new NextRequest("http://localhost:3000/api/quickdb/onboarding/step-2", {
            headers: { cookie: `${QDB_PLAN_PICK_COOKIE_NAME}=${pick}` },
        });
        const session = { user: { roles: [], permissions: [] } } as unknown as WebSessionContext;

        const withPick = completedOnboardingRedirect(req, session);
        const to = new URL(withPick.headers.get("location") ?? "");
        assert.equal(`${to.pathname}${to.search}`, billingPathForPlan("team_pro"));
        assert.equal(withPick.cookies.get(QDB_PLAN_PICK_COOKIE_NAME)?.maxAge, 0, "the pick is used once");

        const chose = completedOnboardingRedirect(req, session, { usePick: false });
        assert.match(chose.headers.get("location") ?? "", /\/quickdb\/settings\/billing\?ok=welcome$/);

        const noPick = completedOnboardingRedirect(new NextRequest("http://localhost:3000/x"), session);
        assert.match(noPick.headers.get("location") ?? "", /\?ok=welcome$/);
    });
});
