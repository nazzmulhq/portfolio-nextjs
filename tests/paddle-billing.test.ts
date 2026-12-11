import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareSections, featureCell, rowIsSame } from "../src/components/quickdb-portal/PlanCompare";
import { lowerFirst } from "../src/components/quickdb-portal/format";
import {
    coverageFromKeys,
    gainsRemainder,
    planGains,
    planGainsOver,
    toolCoverage,
} from "../src/components/quickdb-portal/PlanPicker";
import { hmacSha256Hex } from "../src/lib/qdb/crypto";
import {
    mapPaddleStatus,
    PADDLE_PRICE_ID_RE,
    paddleApiBase,
    paddleCheckoutUrl,
    paddlePriceMismatch,
    verifyPaddleSignature,
} from "../src/lib/qdb/services/paddleService";
import type { PlanWithFeatures } from "../src/lib/qdb/services/types";
import { isPaddleCheckoutPath, portalCsp } from "../src/proxy";

// Paddle Billing (paddleService.ts): webhook signatures, the price check that
// keeps Paddle's charge equal to the plan's price, and the checkout page's CSP.

const SECRET = "pdl_ntfset_test_secret";
const BODY = '{"event_id":"evt_01","event_type":"transaction.completed","data":{"id":"txn_01"}}';
const sign = (ts: number, body = BODY, secret = SECRET) => `ts=${ts};h1=${hmacSha256Hex(secret, `${ts}:${body}`)}`;

describe("Paddle webhook signatures", () => {
    const now = 1_800_000_000;
    it("accepts Paddle's ts/h1 signature over ts:body", () => {
        assert.ok(verifyPaddleSignature(BODY, sign(now), SECRET, now));
        // A rotating secret sends two h1 values; either may match.
        assert.ok(verifyPaddleSignature(BODY, `ts=${now};h1=deadbeef;h1=${sign(now).split("h1=")[1]}`, SECRET, now));
    });
    it("rejects a changed body, a wrong secret, old timestamps and junk", () => {
        assert.ok(!verifyPaddleSignature(`${BODY} `, sign(now), SECRET, now));
        assert.ok(!verifyPaddleSignature(BODY, sign(now, BODY, "other"), SECRET, now));
        assert.ok(!verifyPaddleSignature(BODY, sign(now - 3600), SECRET, now));
        assert.ok(!verifyPaddleSignature(BODY, null, SECRET, now));
        assert.ok(!verifyPaddleSignature(BODY, "ts=abc;h1=00", SECRET, now));
        assert.ok(!verifyPaddleSignature(BODY, sign(now), "", now));
    });
});

describe("Paddle prices and ids", () => {
    const plan = { priceCents: 1900, currency: "usd", billingInterval: "month" };
    const price = {
        id: "pri_01h8xce4x86pq3eppcmsch3nx",
        status: "active",
        unit_price: { amount: "1900", currency_code: "USD" },
        billing_cycle: { interval: "month", frequency: 1 },
    };
    it("matches a price with the same amount, currency and interval", () => {
        assert.equal(paddlePriceMismatch(price, plan), null);
        assert.ok(PADDLE_PRICE_ID_RE.test(price.id));
        assert.ok(!PADDLE_PRICE_ID_RE.test("price_1Pq123"));
    });
    it("names what differs", () => {
        assert.match(paddlePriceMismatch({ ...price, unit_price: { amount: "2900", currency_code: "USD" } }, plan) ?? "", /29\.00/);
        assert.match(paddlePriceMismatch({ ...price, unit_price: { amount: "1900", currency_code: "EUR" } }, plan) ?? "", /EUR/);
        assert.match(paddlePriceMismatch({ ...price, billing_cycle: { interval: "year", frequency: 1 } }, plan) ?? "", /month/);
        assert.match(paddlePriceMismatch({ ...price, billing_cycle: null }, plan) ?? "", /month/);
        assert.match(paddlePriceMismatch({ ...price, status: "archived" }, plan) ?? "", /archived/);
    });
    it("talks to the sandbox only with sandbox keys, and maps statuses", () => {
        assert.equal(paddleApiBase("sandbox"), "https://sandbox-api.paddle.com");
        assert.equal(paddleApiBase("production"), "https://api.paddle.com");
        assert.equal(mapPaddleStatus("past_due"), "past_due");
        assert.equal(mapPaddleStatus("canceled"), "canceled");
        assert.equal(mapPaddleStatus(undefined), "active");
        assert.equal(
            paddleCheckoutUrl("https://bynazmul.com", "txn_01abc"),
            "https://bynazmul.com/quickdb/checkout?_ptxn=txn_01abc&qdb=1",
        );
    });
});

describe("Paddle checkout page CSP", () => {
    const opts = { isDev: false, nodeDev: false };
    it("applies to the checkout page only", () => {
        assert.ok(isPaddleCheckoutPath("/quickdb/checkout"));
        assert.ok(isPaddleCheckoutPath("/p/quickdb/checkout/"));
        assert.ok(!isPaddleCheckoutPath("/quickdb/checkout/x"));
        assert.ok(!isPaddleCheckoutPath("/quickdb/billing"));
    });
    it("lets Paddle.js load, frame its overlay and call its API there", () => {
        const csp = portalCsp("n0nce", { ...opts, paddleCheckout: true });
        assert.match(csp, /script-src [^;]*https:\/\/cdn\.paddle\.com/);
        assert.match(csp, /frame-src [^;]*https:\/\/buy\.paddle\.com [^;]*https:\/\/sandbox-buy\.paddle\.com/);
        assert.match(csp, /connect-src [^;]*https:\/\/api\.paddle\.com/);
        assert.match(csp, /style-src 'self' 'unsafe-inline'/);
        assert.match(csp, /frame-ancestors 'none'/);
    });
    it("keeps every other portal page strict", () => {
        const csp = portalCsp("n0nce", { ...opts, paddleCheckout: false });
        assert.ok(!csp.includes("paddle.com"));
        assert.match(csp, /style-src 'self' 'nonce-n0nce'/);
        assert.ok(!csp.includes("'unsafe-inline'"));
    });
});

const basePlan = (over: Partial<PlanWithFeatures>): PlanWithFeatures => ({
    id: "p",
    code: "p",
    name: "P",
    priceCents: 0,
    currency: "usd",
    billingInterval: "month",
    stripePriceId: null,
    paddlePriceId: null,
    deviceLimit: 1,
    description: "",
    isActive: true,
    isPublic: true,
    sortOrder: 0,
    badgeLabel: null,
    features: [],
    ...over,
});
const on = (featureKey: string, gates: Partial<PlanWithFeatures["features"][number]> = {}) => ({
    featureKey,
    enabled: true,
    availableFrom: null,
    availableUntil: null,
    minVersion: null,
    ...gates,
});

describe("Plan comparison", () => {
    const free = basePlan({ id: "f", code: "free", name: "Free", features: [on("connections"), on("query_console")] });
    const pro = basePlan({
        id: "x",
        code: "pro",
        name: "Pro",
        priceCents: 1900,
        deviceLimit: 3,
        features: [on("connections"), on("query_console"), on("erd"), on("data_delete"), on("ai_chat", { minVersion: "1.2.30" })],
    });
    const sections = compareSections([free, pro], [], { refundDays: 30, now: Date.parse("2026-12-12T00:00:00Z") });
    const row = (key: string) => sections.flatMap(s => s.rows).find(r => r.key === key);

    it("lists plan basics, then only the tools and actions some plan includes", () => {
        assert.equal(sections[0].title, "Plan");
        assert.deepEqual(row("price")?.cells, [{ kind: "text", text: "Free" }, { kind: "text", text: "$19 / month" }]);
        assert.deepEqual(row("refund")?.cells, [{ kind: "no" }, { kind: "text", text: "30 days" }]);
        assert.deepEqual(row("erd")?.cells, [{ kind: "no" }, { kind: "yes" }]);
        assert.deepEqual(row("ai_chat")?.cells, [{ kind: "no" }, { kind: "version", min: "1.2.30" }]);
        assert.equal(row("pivot"), undefined);
        assert.equal(row("about"), undefined, "no About row while no plan has a description");
        assert.ok(sections.some(s => s.title === "Actions: Data"));
    });
    it("marks rows every plan agrees on, for Show only differences", () => {
        assert.ok(rowIsSame(row("connections")!));
        assert.ok(!rowIsSame(row("erd")!));
    });
    it("reads date gates", () => {
        const now = Date.parse("2026-12-12T00:00:00Z");
        const gated = basePlan({
            features: [on("erd", { availableFrom: "2027-01-01T00:00:00.000Z" }), on("pivot", { availableUntil: "2026-01-01T00:00:00.000Z" })],
        });
        assert.equal(featureCell(gated, "erd", now).kind, "soon");
        assert.equal(featureCell(gated, "pivot", now).kind, "no");
        assert.equal(featureCell(gated, "missing", now).kind, "no");
    });
});

describe("Onboarding plan picker", () => {
    const free = basePlan({ id: "f", name: "Free", features: [on("connections"), on("query_console"), on("data_export")] });
    const pro = basePlan({
        id: "x",
        name: "Pro",
        priceCents: 1900,
        features: [on("connections"), on("query_console"), on("data_export"), on("erd"), on("data_delete"), on("data_insert")],
    });

    it("says what each plan adds over the next cheaper one", () => {
        const gains = planGains([pro, free], []);
        assert.equal(gains.get("f")?.base, null);
        assert.deepEqual(gains.get("x")?.items, ["ERD Diagram"]);
        assert.equal(gains.get("x")?.base, "Free");
        assert.equal(gains.get("x")?.actions.length, 2);
    });
    it("words what didn't fit", () => {
        assert.equal(gainsRemainder({ base: null, items: ["a"], actions: [] }), null);
        assert.equal(gainsRemainder({ base: null, items: [], actions: ["Export & backup"] }), "And the export & backup action.");
        assert.equal(
            gainsRemainder({ base: "Free", items: ["a", "b", "c", "d", "e", "f"], actions: ["Add rows", "Delete rows", "Edit rows"] }),
            "And 2 more tools, plus 3 more actions, such as add rows and delete rows.",
        );
    });
    it("fills the tool grid by group", () => {
        const cov = toolCoverage(free);
        assert.equal(cov.included, 2);
        assert.equal(cov.rows.map(r => r.category).join(","), "Core,Productivity,Insights,AI");
        assert.equal(cov.rows.flatMap(r => r.tools).length, cov.total);
    });
    it("keeps acronyms when lowercasing names mid-sentence", () => {
        assert.equal(lowerFirst("Delete rows"), "delete rows");
        assert.equal(lowerFirst("AI agent writes"), "AI agent writes");
        assert.equal(gainsRemainder({ base: null, items: [], actions: ["AI agent writes"] }), "And the AI agent writes action.");
    });
});

describe("Plan & billing", () => {
    const pro = basePlan({
        id: "x",
        name: "Pro",
        priceCents: 1900,
        features: [on("connections"), on("query_console"), on("erd"), on("data_delete"), on("data_insert"), on("support")],
    });

    it("fills the tool grid from the member's own entitlements", () => {
        const cov = coverageFromKeys(new Set(["connections", "erd", "data_delete"]));
        assert.equal(cov.included, 2, "actions are not tools");
        assert.equal(cov.rows.flatMap(r => r.tools).find(t => t.key === "erd")?.state, "on");
        assert.equal(cov.rows.flatMap(r => r.tools).find(t => t.key === "pivot")?.state, "off");
    });
    it("says what the next plan adds over what the member has, admin grants included", () => {
        // An admin already granted ERD and the delete action, so neither counts as a gain.
        const have = new Set(["connections", "query_console", "erd", "data_delete"]);
        const g = planGainsOver(pro, have, "Free", [{ key: "support", name: "Priority support" } as never]);
        assert.equal(g.base, "Free");
        assert.deepEqual(g.items, ["Priority support"]);
        assert.deepEqual(g.actions.length, 1);
    });
});
