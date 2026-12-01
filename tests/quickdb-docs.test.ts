import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { ALL_PAGES } from "../src/components/quickdb-docs/nav";
import { config } from "../src/proxy";

// The user guide shares /quickdb with the portal. The guide is prerendered, so
// the proxy (per-request CSP nonce) must skip it, and must still cover every
// portal route. The matcher has to be literal strings, so check it here.

const APP_QUICKDB = path.join(__dirname, "../src/app/quickdb");

/** First URL segments of the portal routes (route groups are see-through). */
function portalSegments(dir: string): string[] {
    const out: string[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!e.isDirectory()) continue;
        if (e.name === "(docs)") continue;
        if (e.name.startsWith("(")) {
            out.push(...portalSegments(path.join(dir, e.name)));
        } else if (!e.name.startsWith("[")) {
            out.push(e.name);
        }
    }
    return out;
}

const quickdbMatchers = config.matcher
    .filter(m => m.includes("quickdb/(("))
    .map(m => ({
        prefix: m.slice(0, m.indexOf("quickdb/") + "quickdb".length),
        re: new RegExp(`^${m}$`),
    }));

const guideSegments = [...new Set(ALL_PAGES.map(p => p.slug.split("/")[0]))];
const portal = portalSegments(APP_QUICKDB);

describe("QuickDB user guide routes", () => {
    it("finds the matchers and routes it checks", () => {
        assert.equal(quickdbMatchers.length, 2);
        assert.ok(portal.includes("login") && portal.includes("admin"));
        assert.ok(guideSegments.length >= 10);
    });

    it("no guide section shares a URL segment with a portal route", () => {
        assert.deepEqual(
            guideSegments.filter(s => portal.includes(s)),
            [],
        );
    });

    it("the proxy skips the guide home and every guide page", () => {
        for (const { prefix, re } of quickdbMatchers) {
            assert.ok(!re.test(prefix), `${prefix} is proxied`);
            for (const p of ALL_PAGES) {
                const url = `${prefix}/${p.slug}`;
                assert.ok(!re.test(url), `${url} is proxied`);
            }
        }
    });

    it("the proxy still covers every portal route", () => {
        for (const { prefix, re } of quickdbMatchers) {
            for (const seg of portal) {
                assert.ok(
                    re.test(`${prefix}/${seg}`),
                    `${prefix}/${seg} skips the proxy`,
                );
                assert.ok(
                    re.test(`${prefix}/${seg}/x`),
                    `${prefix}/${seg}/x skips the proxy`,
                );
            }
            // Only whole section names are skipped.
            assert.ok(re.test(`${prefix}/database`));
            assert.ok(re.test(`${prefix}/docs`));
        }
    });
});
