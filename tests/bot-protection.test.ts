import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { SITE_SECURITY_HEADERS } from "../security-headers.mjs";
import robots from "../src/app/robots";
import { botBlockedResponse, checkBotAccess } from "../src/lib/qdb/botGuard";

function req(
    pathname: string,
    headers: Record<string, string> = {},
): NextRequest {
    return new NextRequest(`https://bynazmul.com${pathname}`, { headers });
}

const CHROME_UA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36";

describe("Bot & AI agent protection", () => {
    it("allows real browsers on QuickDB portal & browser APIs", () => {
        for (const p of [
            "/quickdb/login",
            "/quickdb/admin/users",
            "/quickdb/billing",
            "/api/quickdb/auth/email/request",
        ]) {
            const res = checkBotAccess(req(p, { "user-agent": CHROME_UA }));
            assert.equal(res.blocked, false, `${p} should allow Chrome`);
        }
    });

    it("blocks AI crawlers, AI browser agents, headless browsers, scanners, and CLI clients on portal routes", () => {
        const blockedAgents = [
            "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
            "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0",
            "ClaudeBot/1.0; +claudebot@anthropic.com",
            "PerplexityBot/1.0 (+https://perplexity.ai/perplexitybot)",
            "Google-Extended",
            "Bytespider",
            "CCBot/2.0",
            "Browser-Use/0.1",
            "FirecrawlAgent/1.0",
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/130.0.0.0 Safari/537.36",
            "Playwright/1.50.0",
            "curl/8.7.1",
            "python-requests/2.32.3",
            "sqlmap/1.8",
            "Googlebot/2.1 (+http://www.google.com/bot.html)",
            "",
        ];

        for (const ua of blockedAgents) {
            const res = checkBotAccess(
                req("/quickdb/login", ua ? { "user-agent": ua } : {}),
            );
            assert.equal(
                res.blocked,
                true,
                `Expected UA "${ua}" to be blocked on /quickdb/login`,
            );
        }
    });

    it("blocks spoofed HeadlessChrome Client Hints and AI Web-Bot-Auth headers", () => {
        const ch = checkBotAccess(
            req("/quickdb/login", {
                "user-agent": CHROME_UA,
                "sec-ch-ua": '"HeadlessChrome";v="136", "Not.A/Brand";v="8"',
            }),
        );
        assert.equal(ch.blocked, true);
        assert.equal(ch.reason, "headless_browser");

        const sig = checkBotAccess(
            req("/quickdb/login", {
                "user-agent": CHROME_UA,
                "signature-agent": '"https://chatgpt.com"',
            }),
        );
        assert.equal(sig.blocked, true);
        assert.equal(sig.reason, "automation_header");
    });

    it("exempts payment webhooks, healthz, and QuickDB VS Code extension API calls (while still blocking explicit AI bots on extension APIs)", () => {
        assert.equal(
            checkBotAccess(
                req("/api/quickdb/webhooks/stripe", {
                    "user-agent": "Stripe/1.0 (+https://stripe.com/docs/webhooks)",
                }),
            ).blocked,
            false,
        );
        assert.equal(
            checkBotAccess(
                req("/api/quickdb/webhooks/paddle", {
                    "user-agent": "Paddle",
                }),
            ).blocked,
            false,
        );
        assert.equal(
            checkBotAccess(
                req("/api/quickdb/healthz", { "user-agent": "curl/8.7.1" }),
            ).blocked,
            false,
        );
        assert.equal(
            checkBotAccess(
                req("/api/quickdb/extension/heartbeat", {
                    "user-agent": "undici",
                }),
            ).blocked,
            false,
        );
        assert.equal(
            checkBotAccess(
                req("/api/quickdb/access/lease", {
                    "user-agent": "QuickDB-VSCode/2.1.0",
                }),
            ).blocked,
            false,
        );
        // Explicit AI bot still blocked even on extension endpoints
        assert.equal(
            checkBotAccess(
                req("/api/quickdb/extension/heartbeat", {
                    "user-agent": "ClaudeBot/1.0",
                }),
            ).blocked,
            true,
        );
    });

    it("returns 403 JSON on API routes and 403 HTML on portal pages with no-store & noai headers", () => {
        const apiRes = botBlockedResponse("/api/quickdb/admin/users");
        assert.equal(apiRes.status, 403);
        assert.equal(apiRes.headers.get("x-bot-guard"), "blocked");
        assert.ok(apiRes.headers.get("x-robots-tag")?.includes("noai"));

        const htmlRes = botBlockedResponse("/quickdb/login");
        assert.equal(htmlRes.status, 403);
        assert.ok(
            htmlRes.headers.get("content-type")?.includes("text/html"),
        );
    });

    it("robots.ts disallows AI crawlers & private portal routes while keeping public pages search-indexable", () => {
        const config = robots();
        const rules = Array.isArray(config.rules)
            ? config.rules
            : [config.rules];
        const aiRule = rules.find(
            r => Array.isArray(r.userAgent) && r.userAgent.includes("GPTBot"),
        );
        const defaultRule = rules.find(r => r.userAgent === "*");
        assert.ok(aiRule && aiRule.disallow === "/");
        assert.ok(defaultRule && defaultRule.allow === "/");
        assert.ok(
            Array.isArray(defaultRule.disallow) &&
                defaultRule.disallow.includes("/quickdb/login") &&
                defaultRule.disallow.includes("/api/"),
        );

        const headers = new Map(
            SITE_SECURITY_HEADERS.map(h => [h.key.toLowerCase(), h.value]),
        );
        assert.equal(headers.get("x-robots-tag"), "noai, noimageai");
        assert.equal(
            headers.get("content-signal"),
            "ai-train=no, ai-input=no, search=yes",
        );
    });
});
