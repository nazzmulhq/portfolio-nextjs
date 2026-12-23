import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const BLOCKED_AI_AND_SCRAPER_BOTS = [
    "GPTBot",
    "ChatGPT-User",
    "OAI-SearchBot",
    "ClaudeBot",
    "Claude-Web",
    "Claude-User",
    "Claude-SearchBot",
    "anthropic-ai",
    "PerplexityBot",
    "Perplexity-User",
    "Google-Extended",
    "GoogleOther",
    "Google-CloudVertexBot",
    "Applebot-Extended",
    "Meta-ExternalAgent",
    "Meta-ExternalFetcher",
    "FacebookBot",
    "Bytespider",
    "CCBot",
    "Amazonbot",
    "cohere-ai",
    "cohere-training-data-crawler",
    "MistralAI-User",
    "DeepSeekBot",
    "DuckAssistBot",
    "Diffbot",
    "YouBot",
    "AI2Bot",
    "Ai2Bot-Dolma",
    "Omgili",
    "Omgilibot",
    "Timpibot",
    "Webz.io",
    "PetalBot",
    "ImagesiftBot",
    "Scrapy",
    "AhrefsBot",
    "SemrushBot",
    "MJ12bot",
    "DotBot",
    "BLEXBot",
    "DataForSeoBot",
];

const PRIVATE_PORTAL_PATHS = [
    "/api/",
    "/quickdb/login",
    "/quickdb/admin",
    "/quickdb/settings",
    "/quickdb/billing",
    "/quickdb/checkout",
    "/quickdb/onboarding",
    "/quickdb/auth",
    "/quickdb/extension",
    "/quickdb/check-email",
    "/quickdb/link-expired",
    "/quickdb/maintenance",
];

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: BLOCKED_AI_AND_SCRAPER_BOTS,
                disallow: "/",
            },
            {
                userAgent: "*",
                allow: "/",
                disallow: PRIVATE_PORTAL_PATHS,
            },
        ],
        sitemap: "https://bynazmul.com/sitemap.xml",
    };
}
