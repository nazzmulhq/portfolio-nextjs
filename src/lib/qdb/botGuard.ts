import { type NextRequest, NextResponse } from "next/server";

export type BotBlockReason =
    | "missing_user_agent"
    | "ai_agent_or_crawler"
    | "headless_browser"
    | "automation_header"
    | "crawler_or_scanner"
    | "cli_http_client";

export interface BotCheckResult {
    blocked: boolean;
    reason?: BotBlockReason;
    matched?: string;
}

/**
 * Payment webhooks & infra health probes are verified cryptographically or by
 * upstream infrastructure and must never be rejected by User-Agent heuristics.
 */
const ALWAYS_EXEMPT_PATH_RE =
    /^(?:\/p)?\/api\/quickdb\/(?:webhooks\/(?:stripe|paddle)|healthz)(?:\/|$)/;

/**
 * Endpoints called directly by the QuickDB VS Code / desktop extension (which
 * uses Node/Electron fetch clients rather than a web browser). Explicit AI
 * crawlers, scrapers, headless browsers, and scanners are STILL blocked here,
 * while standard programmatic HTTP clients are allowed.
 */
const EXTENSION_API_PATH_RE =
    /^(?:\/p)?\/api\/quickdb\/(?:extension\/|access\/|oauth\/token$|auth\/(?:token|refresh|revoke|session|me|transactions)$|subscription\/|usage\/)/;

/** Known AI training crawlers, AI search bots, and autonomous browser agents. */
const AI_AND_AGENT_UA_RE =
    /(?:gptbot|chatgpt-user|oai-searchbot|openai|claudebot|claude-web|claude-user|claude-searchbot|anthropic-ai|perplexitybot|perplexity-user|google-extended|googleother|google-cloudvertexbot|gemini-deep-research|bytespider|ccbot|meta-externalagent|meta-externalfetcher|facebookbot|applebot-extended|amazonbot|cohere-ai|cohere-training-data-crawler|mistralai-user|deepseekbot|duckassistbot|youbot|diffbot|ai2bot|omgili|timpibot|webz\.io|firecrawl|crawl4ai|browser-use|skyvern|stagehand|computer-use|langchain|llamaindex|tavily|exabot|kangaroobot|pangubot|petalbot|imagesiftbot|scrapy|apify)|\b(?:jina|manus)\b/i;

/** Headless browser and browser-automation framework User-Agents. */
const HEADLESS_UA_RE =
    /(?:headlesschrome|playwright|puppeteer|phantomjs|selenium|webdriver|slimerjs|casperjs|\bsplash\b)/i;

/** Search crawlers, SEO scrapers, and vulnerability scanners (blocked on private portal/APIs). */
const CRAWLER_AND_SCANNER_UA_RE =
    /\b(?:googlebot|bingbot|baiduspider|yandexbot|duckduckbot|applebot|slurp|sogou|seznambot|ahrefsbot|semrushbot|dotbot|mj12bot|blexbot|dataforseobot|sqlmap|nikto|nmap|masscan|zgrab|gobuster|dirbuster|ffuf|nuclei|wpscan|acunetix|nessus|hydra|censys|shodan|internetmeasurement|crawler|spider)\b/i;

/** Generic CLI / scripting HTTP clients (blocked on portal HTML & browser-only APIs). */
const CLI_CLIENT_UA_RE =
    /(?:^|\s)(?:curl\/|wget\/|python-requests|python-urllib|httpx\/|aiohttp\/|go-http-client|libwww-perl|java\/|apache-httpclient|okhttp\/|ruby|php\/|node-fetch|undici|axios\/|got\/|superagent|mechanize|lwp-trivial|httpie|postmanruntime|insomnia\/)/i;

/** Headers sent by automated AI agents (RFC Web Bot Auth) or browser-automation proxies. */
const AUTOMATION_HEADER_NAMES = [
    "signature-agent",
    "x-ai-agent",
    "x-agent-name",
    "x-bot",
    "x-crawler",
    "x-playwright",
    "x-puppeteer",
] as const;

export function checkBotAccess(req: NextRequest): BotCheckResult {
    const pathname = req.nextUrl.pathname;

    // 1. Always allow signed payment webhooks & health checks.
    if (ALWAYS_EXEMPT_PATH_RE.test(pathname)) {
        return { blocked: false };
    }

    const ua = (req.headers.get("user-agent") ?? "").trim();
    const secChUa = (req.headers.get("sec-ch-ua") ?? "").trim();

    // 2. Check explicit automation / AI-agent HTTP headers.
    for (const headerName of AUTOMATION_HEADER_NAMES) {
        if (req.headers.get(headerName)) {
            return {
                blocked: true,
                reason: "automation_header",
                matched: headerName,
            };
        }
    }

    // 3. Detect HeadlessChrome spoofed in Client Hints (`Sec-CH-UA`).
    if (secChUa && /headlesschrome/i.test(secChUa)) {
        return {
            blocked: true,
            reason: "headless_browser",
            matched: "sec-ch-ua:HeadlessChrome",
        };
    }

    // 4. Always block explicit AI agents, AI crawlers, headless browsers, and scanners.
    const aiMatch = AI_AND_AGENT_UA_RE.exec(ua);
    if (aiMatch) {
        return {
            blocked: true,
            reason: "ai_agent_or_crawler",
            matched: aiMatch[0],
        };
    }

    const headlessMatch = HEADLESS_UA_RE.exec(ua);
    if (headlessMatch) {
        return {
            blocked: true,
            reason: "headless_browser",
            matched: headlessMatch[0],
        };
    }

    const scannerMatch = CRAWLER_AND_SCANNER_UA_RE.exec(ua);
    if (scannerMatch) {
        return {
            blocked: true,
            reason: "crawler_or_scanner",
            matched: scannerMatch[0],
        };
    }

    // 5. Extension API endpoints allow non-browser Node/VS Code clients (Bearer auth).
    if (EXTENSION_API_PATH_RE.test(pathname)) {
        return { blocked: false };
    }

    // 6. Portal pages & browser-only APIs require a real browser User-Agent.
    if (ua.length < 8) {
        return {
            blocked: true,
            reason: "missing_user_agent",
            matched: ua || "(empty)",
        };
    }

    const cliMatch = CLI_CLIENT_UA_RE.exec(ua);
    if (cliMatch) {
        return {
            blocked: true,
            reason: "cli_http_client",
            matched: cliMatch[0].trim(),
        };
    }

    return { blocked: false };
}

export function botBlockedResponse(pathname: string): NextResponse {
    const headers: Record<string, string> = {
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow, noarchive, noai, noimageai",
        "X-Bot-Guard": "blocked",
    };

    if (/^(?:\/p)?\/api\/quickdb(?:\/|$)/.test(pathname)) {
        return NextResponse.json(
            {
                error: {
                    code: "BOT_ACCESS_DENIED",
                    message: "Automated or AI agent access is not permitted.",
                },
            },
            { status: 403, headers },
        );
    }

    const html =
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noai,noimageai"><title>403 Forbidden</title></head><body><h1>403 Forbidden</h1><p>Automated bots and AI agents are not permitted to access this area.</p></body></html>';

    return new NextResponse(html, {
        status: 403,
        headers: {
            ...headers,
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy":
                "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        },
    });
}
