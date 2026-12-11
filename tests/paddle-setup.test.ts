import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { getQdbConfig } from "../src/lib/qdb/config";
import { hmacSha256Hex } from "../src/lib/qdb/crypto";
import { billingRepository, userRepository } from "../src/lib/qdb/repositories";
import { processPaddleWebhook } from "../src/lib/qdb/services/paddleService";
import {
    ensurePaddleWebhook,
    getPaddleSetupStatus,
    PADDLE_EVENTS,
    setPaddlePaymentLink,
} from "../src/lib/qdb/services/paddleSetupService";

// The admin's Paddle setup (paddleSetupService.ts) and the webhook secret read
// back from Paddle, against a fake Paddle API. Placeholder settings only: this
// process never talks to Paddle or a database.

process.env.QUICKDB_PADDLE_API_KEY = "pdl_sdbx_apikey_placeholder";
process.env.QUICKDB_PADDLE_CLIENT_TOKEN = "test_placeholder";
process.env.QUICKDB_SITE_URL = "https://example.test";
delete process.env.QUICKDB_PADDLE_WEBHOOK_SECRET;
getQdbConfig(true);

const HOOK_URL = "https://example.test/api/quickdb/webhooks/paddle";
const SECRET = "pdl_ntfset_placeholder_secret";

type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
let routes: Record<string, (body: unknown) => { status?: number; json: unknown }> = {};

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: url.pathname + url.search, body });
    assert.equal(url.origin, "https://sandbox-api.paddle.com", "a sandbox key talks to the sandbox API");
    const handler = routes[`${method} ${url.pathname}`];
    const res = handler ? handler(body) : { status: 404, json: { error: { code: "not_found", detail: "Not found" } } };
    return new Response(JSON.stringify(res.json), { status: res.status ?? 200 });
}) as typeof fetch;
after(() => {
    globalThis.fetch = realFetch;
});

// Audit rows and webhook bookkeeping would need the database.
userRepository.insertAuditLog = async () => undefined;
billingRepository.isPaddleEventProcessed = async () => true;

const destination = (events: string[], active = true) => ({
    id: "ntfset_01",
    type: "url",
    destination: HOOK_URL,
    active,
    endpoint_secret_key: SECRET,
    subscribed_events: events.map(name => ({ name })),
});

beforeEach(() => {
    calls = [];
    routes = {
        "GET /prices": () => ({ json: { data: [] } }),
        "GET /settings/checkout-url": () => ({ json: { data: { default_url: null } } }),
        "GET /notification-settings": () => ({ json: { data: [] } }),
    };
});

const plan = (over: Record<string, unknown> = {}) => ({
    id: "p1",
    name: "Pro",
    priceCents: 1900,
    currency: "usd",
    billingInterval: "month",
    isPublic: true,
    paddlePriceId: null as string | null,
    ...over,
});

describe("Paddle setup checklist", () => {
    it("reports each step from Paddle's answers", async () => {
        routes["GET /notification-settings"] = () => ({ json: { data: [destination(["transaction.completed"])] } });
        routes["GET /prices/pri_01aaaaaaaaaaaa"] = () => ({
            json: {
                data: {
                    id: "pri_01aaaaaaaaaaaa",
                    status: "active",
                    unit_price: { amount: "1900", currency_code: "USD" },
                    billing_cycle: { interval: "month", frequency: 1 },
                },
            },
        });
        const status = await getPaddleSetupStatus([
            plan({ id: "a", paddlePriceId: "pri_01aaaaaaaaaaaa" }),
            plan({ id: "b" }),
            plan({ id: "c", paddlePriceId: "pri_01bbbbbbbbbbbb" }),
        ]);
        assert.equal(status.environment, "sandbox");
        assert.ok(status.clientTokenMatches);
        assert.deepEqual(status.api, { ok: true, value: null });
        assert.deepEqual(status.paymentLink, {
            ok: true,
            value: { expected: "https://example.test/quickdb/checkout", current: null },
        });
        assert.ok(status.webhook?.ok);
        assert.equal(status.webhook.value.id, "ntfset_01");
        assert.deepEqual(status.webhook.value.missingEvents, PADDLE_EVENTS.filter(e => e !== "transaction.completed"));
        assert.equal(status.webhook.value.envSecretMatches, null);
        assert.deepEqual(
            status.plans.map(p => [p.plan.id, p.state]),
            [
                ["a", "ok"],
                ["b", "none"],
                ["c", "mismatch"],
            ],
        );
    });

    it("explains a missing API permission", async () => {
        routes["GET /settings/checkout-url"] = () => ({
            status: 403,
            json: { error: { code: "forbidden", detail: "missing checkout_settings.read" } },
        });
        const status = await getPaddleSetupStatus([]);
        assert.equal(status.paymentLink?.ok, false);
        assert.match(status.paymentLink && !status.paymentLink.ok ? status.paymentLink.message : "", /lacks a permission/);
    });
});

describe("Paddle setup steps", () => {
    const actor = { actorUserId: "u1" };

    it("points the default payment link at the checkout page", async () => {
        routes["PATCH /settings/checkout-url"] = () => ({ json: { data: { default_url: "x" } } });
        assert.deepEqual(await setPaddlePaymentLink(actor), { ok: true });
        assert.deepEqual(calls.at(-1), {
            method: "PATCH",
            path: "/settings/checkout-url",
            body: { default_url: "https://example.test/quickdb/checkout" },
        });
    });

    it("creates the notification destination with every event", async () => {
        routes["POST /notification-settings"] = () => ({ status: 201, json: { data: destination([...PADDLE_EVENTS]) } });
        assert.deepEqual(await ensurePaddleWebhook(actor), { ok: true, created: true });
        const post = calls.find(c => c.method === "POST");
        assert.equal((post?.body as { destination: string }).destination, HOOK_URL);
        assert.deepEqual((post?.body as { subscribed_events: string[] }).subscribed_events, [...PADDLE_EVENTS]);
    });

    it("turns an existing destination on and keeps its other events", async () => {
        routes["GET /notification-settings"] = () => ({ json: { data: [destination(["customer.created"], false)] } });
        routes["PATCH /notification-settings/ntfset_01"] = () => ({ json: { data: {} } });
        assert.deepEqual(await ensurePaddleWebhook(actor), { ok: true, created: false });
        const patch = calls.find(c => c.method === "PATCH")?.body as { active: boolean; subscribed_events: string[] };
        assert.equal(patch.active, true);
        assert.deepEqual(patch.subscribed_events, ["customer.created", ...PADDLE_EVENTS]);
    });
});

describe("Webhook secret read from Paddle", () => {
    const body = JSON.stringify({ event_id: "evt_01", event_type: "transaction.completed", data: { id: "txn_01" } });
    const ts = () => Math.floor(Date.now() / 1000);

    it("verifies with the destination's secret when the variable is unset", async () => {
        routes["GET /notification-settings"] = () => ({ json: { data: [destination([...PADDLE_EVENTS])] } });
        const t = ts();
        const res = await processPaddleWebhook({
            rawBody: body,
            signatureHeader: `ts=${t};h1=${hmacSha256Hex(SECRET, `${t}:${body}`)}`,
        });
        assert.deepEqual(res, { ok: true, status: 200, message: "Duplicate event ignored." });
    });

    it("rejects a forged signature, re-reading the secret at most once a minute", async () => {
        const t = ts();
        const forged = { rawBody: body, signatureHeader: `ts=${t};h1=${hmacSha256Hex("wrong", `${t}:${body}`)}` };
        assert.equal((await processPaddleWebhook(forged)).message, "Invalid Paddle signature.");
        assert.equal((await processPaddleWebhook(forged)).message, "Invalid Paddle signature.");
        assert.equal(calls.filter(c => c.path === "/notification-settings").length, 0, "served from the cache");
    });
});
