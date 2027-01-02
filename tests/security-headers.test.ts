import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { buildCustomRoute } from "next/dist/lib/build-custom-route";
import {
    GUIDE_AREAS,
    SITE_CSP,
    SITE_HEADERS_SOURCE,
    SITE_SECURITY_HEADERS,
} from "../security-headers.mjs";
import { LEGAL_PAGES } from "../src/components/quickdb-docs/legalPages";
import { ALL_PAGES } from "../src/components/quickdb-docs/nav";
import { config as proxyConfig } from "../src/proxy";

// next.config's security headers cover every path the proxy skips, and none of
// the paths it handles (two CSPs on one response would both be enforced and
// break the portal). Match exactly as Next does.

const route = buildCustomRoute("header", {
    source: SITE_HEADERS_SOURCE,
    headers: [],
});
const siteHeaders = new RegExp(route.regex);
const covered = (p: string) => siteHeaders.test(p);

const APP_QUICKDB = path.join(__dirname, "../src/app/quickdb");

/** First URL segments of the portal routes (route groups are see-through). */
function portalSegments(dir: string): string[] {
    const out: string[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!e.isDirectory() || e.name === "(docs)") continue;
        if (e.name.startsWith("(")) {
            out.push(...portalSegments(path.join(dir, e.name)));
        } else if (!e.name.startsWith("[")) {
            out.push(e.name);
        }
    }
    return out;
}

/** Same regex the proxy matcher compiles to (literal strings, see src/proxy.ts). */
const proxied = proxyConfig.matcher.map(m =>
    m.includes(":path*")
        ? new RegExp(`^${m.replace("/:path*", "")}(?:/.*)?$`)
        : new RegExp(`^${m}$`),
);
const isProxied = (p: string) => proxied.some(re => re.test(p));

describe("Site security headers", () => {
    it("guide areas match the guide's pages and the proxy matcher", () => {
        const fromNav = [
            ...new Set(
                [...ALL_PAGES, ...LEGAL_PAGES].map(p => p.slug.split("/")[0]),
            ),
        ];
        assert.deepEqual([...fromNav].sort(), [...GUIDE_AREAS].sort());
        const quickdb = proxyConfig.matcher.filter(m =>
            m.includes("quickdb/(("),
        );
        for (const m of quickdb) {
            assert.ok(
                m.includes(`(?:${GUIDE_AREAS.join("|")})`),
                `proxy matcher ${m} lists other guide areas`,
            );
        }
    });

    it("cover the portfolio, the guide and public routes", () => {
        const pages = [
            "/",
            "/cv",
            "/quick-cicd",
            "/quickdb",
            "/api/cv/generate-pdf",
            "/sitemap.xml",
            "/robots.txt",
            "/manifest.webmanifest",
            "/images/person.png",
            "/some/missing/page",
            ...[...ALL_PAGES, ...LEGAL_PAGES].map(p => `/quickdb/${p.slug}`),
            ...[...ALL_PAGES, ...LEGAL_PAGES].map(p => `/p/quickdb/${p.slug}`),
        ];
        for (const p of pages) {
            assert.ok(covered(p), `${p} gets no security headers`);
            assert.ok(!isProxied(p), `${p} is proxied too`);
        }
    });

    it("leave every proxied path to the proxy", () => {
        const portal = portalSegments(APP_QUICKDB);
        assert.ok(portal.includes("login") && portal.includes("admin"));
        const paths = [
            "/api/quickdb",
            "/api/quickdb/healthz",
            "/api/quickdb/extension/authorize",
            "/quickdb/database",
            ...portal.flatMap(s => [
                `/quickdb/${s}`,
                `/quickdb/${s}/x`,
                `/p/quickdb/${s}`,
            ]),
        ];
        for (const p of paths) {
            assert.ok(isProxied(p), `${p} is not proxied`);
            assert.ok(!covered(p), `${p} would get a second CSP`);
        }
    });

    it("lock down the production policy", () => {
        const csp = SITE_CSP;
        for (const directive of [
            "default-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ]) {
            assert.ok(csp.includes(directive), `CSP lacks ${directive}`);
        }
        assert.ok(
            !csp.includes("'unsafe-eval'"),
            "unsafe-eval outside next dev",
        );
        assert.ok(
            csp
                .split(";")
                .some(
                    directive =>
                        directive.trimStart().startsWith("script-src ") &&
                        directive.includes("https://*.adtrafficquality.google"),
                ),
            "script-src allows AdSense traffic-quality scripts",
        );
        assert.ok(
            csp
                .split(";")
                .some(
                    directive =>
                        directive.trimStart().startsWith("connect-src ") &&
                        directive.includes("https://*.adtrafficquality.google"),
                ),
            "connect-src allows AdSense traffic-quality requests",
        );
        assert.ok(
            !/(^|\s)(\*|https:|http:)(;|\s|$)/.test(csp),
            "CSP allows any host",
        );
        const names = SITE_SECURITY_HEADERS.map(h => h.key.toLowerCase());
        for (const h of [
            "strict-transport-security",
            "x-content-type-options",
            "x-frame-options",
            "referrer-policy",
            "permissions-policy",
        ]) {
            assert.ok(names.includes(h), `missing ${h}`);
        }
    });
});
