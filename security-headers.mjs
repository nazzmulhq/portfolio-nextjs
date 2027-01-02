/**
 * Security headers for everything the proxy (src/proxy.ts) does not handle: the
 * portfolio, /cv, /quick-cicd, the QuickDB user guide, the public CV API, and
 * metadata routes such as the sitemap.
 *
 * The proxy gives the QuickDB portal and API their own, stricter headers with a
 * per-request CSP nonce. A response carrying two CSPs must satisfy both, which
 * would break the portal (Stripe frames and form posts, for one), so these
 * headers skip exactly the paths the proxy matches.
 * tests/security-headers.test.ts checks both sides against Next's own matcher.
 */

const isDev = process.env.NODE_ENV === "development";

/**
 * URL areas of the QuickDB user guide (first segment after /quickdb/). Keep in
 * step with src/components/quickdb-docs/nav.ts and the matcher in src/proxy.ts;
 * the tests fail when they drift.
 */
export const GUIDE_AREAS = [
    "get-started",
    "connections",
    "query",
    "data",
    "visualize",
    "schema",
    "tools",
    "ai",
    "mcp",
    "reference",
    // Terms, Privacy and Refunds (src/components/quickdb-docs/legalPages.ts).
    "legal",
];

const areas = GUIDE_AREAS.join("|");

/** Paths src/proxy.ts handles, without the leading slash (mirrors its matcher). */
const PROXIED = [
    "api/quickdb(?:/|$)",
    `quickdb/(?!(?:${areas})(?:/|$)).`,
    `p/quickdb/(?!(?:${areas})(?:/|$)).`,
].join("|");

/** `headers()` source: every path except the proxied ones. */
export const SITE_HEADERS_SOURCE = `/:path((?!${PROXIED}).*)`;

/**
 * These pages are prerendered, so there is no per-request nonce, and Next
 * bootstraps each page with inline scripts: scripts therefore allow inline code
 * plus Google Analytics and AdSense (layout.tsx). Everything else is
 * limited to what the pages use (Google Fonts, skill icons from img.icons8.com,
 * the hosts Google lists for GA4), and the site can't be framed, can't change
 * its base URL and can't post forms elsewhere. `next dev` also needs eval and
 * its HMR websocket.
 */
const GA = {
    script: "https://www.googletagmanager.com",
    img: "https://*.google-analytics.com https://*.googletagmanager.com",
    // GA4 also beacons to analytics.google.com, www.google.com and, with Google
    // signals on, stats.g.doubleclick.net (/g/collect).
    connect:
        "https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://*.googletagmanager.com https://www.google.com https://stats.g.doubleclick.net",
};

/**
 * Image hosts the blog's imported posts use (src/content/blog): GitHub
 * avatars on the FastAPI people/sponsor pages, screenshots and sponsor logos
 * on fastapi.tiangolo.com, and README badges.
 */
const BLOG_IMG = [
    "https://avatars.githubusercontent.com",
    "https://fastapi.tiangolo.com",
    "https://typer.tiangolo.com",
    "https://img.shields.io",
    "https://coverage-badge.samuelcolvin.workers.dev",
    "https://static.pepy.tech",
    "https://github.com",
].join(" ");

const ADSENSE_SCRIPT = "https://pagead2.googlesyndication.com";
const ADSENSE_HOSTS = `${ADSENSE_SCRIPT} https://googleads.g.doubleclick.net https://tpc.googlesyndication.com`;

export const SITE_CSP = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${GA.script} ${ADSENSE_SCRIPT} https://*.adtrafficquality.google${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src 'self' data: blob: https://img.icons8.com ${GA.img} ${BLOG_IMG} ${ADSENSE_HOSTS}`,
    "media-src 'self'",
    `connect-src 'self' ${GA.connect} ${ADSENSE_HOSTS} https://*.adtrafficquality.google${isDev ? " ws: wss:" : ""}`,
    `frame-src ${ADSENSE_HOSTS} https://www.google.com`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
].join("; ");

export const SITE_SECURITY_HEADERS = [
    { key: "Content-Security-Policy", value: SITE_CSP },
    {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "X-Robots-Tag", value: "noai, noimageai" },
    { key: "Content-Signal", value: "ai-train=no, ai-input=no, search=yes" },
];
