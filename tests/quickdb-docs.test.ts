import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
    ALL_PAGES,
    GROUP_ICON,
    PAGE_ICON,
    SECTIONS,
    SOURCE_PAGES,
} from "../src/components/quickdb-docs/nav";
import { CLIPS } from "../src/components/quickdb-docs/clips";
import { LEGAL_PAGES } from "../src/components/quickdb-docs/legalPages";
import { SHOTS } from "../src/components/quickdb-docs/shots";
import { TOUR } from "../src/components/quickdb-docs/tour";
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

/** Every prerendered page under /quickdb: the guide plus Terms, Privacy and Refunds. */
const STATIC_PAGES = [...ALL_PAGES, ...LEGAL_PAGES];
const guideSegments = [
    ...new Set(STATIC_PAGES.map(p => p.slug.split("/")[0])),
];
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
            for (const p of STATIC_PAGES) {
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

    it("the sidebar lists every page exactly once", () => {
        const listed = SECTIONS.flatMap(sec => sec.pages.map(p => p.slug));
        const all = SOURCE_PAGES.map(p => p.slug);
        assert.equal(
            new Set(listed).size,
            listed.length,
            "a page is listed twice",
        );
        assert.deepEqual([...listed].sort(), [...all].sort());
        assert.ok(SECTIONS.every(sec => sec.pages.length > 0));
    });

    it("every sidebar icon is in the Codicons sprite", () => {
        const sprite = fs.readFileSync(
            path.join(__dirname, "../public/images/quickdb-docs/codicons.svg"),
            "utf8",
        );
        const ids = new Set(
            [...sprite.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]),
        );
        const icons = [...PAGE_ICON.values(), ...GROUP_ICON.values()].map(
            i => i.icon,
        );
        assert.deepEqual(
            [...new Set(icons.filter(i => !ids.has(i)))],
            [],
            "missing from codicons.svg",
        );
    });

    it("every sidebar group has a description on the guide home", () => {
        const home = fs.readFileSync(
            path.join(APP_QUICKDB, "(docs)/page.tsx"),
            "utf8",
        );
        for (const { title } of SECTIONS) {
            const key = /^[A-Za-z]+$/.test(title) ? `${title}:` : `"${title}":`;
            assert.ok(home.includes(key), `no SECTION_BLURB for "${title}"`);
        }
    });

    it("every screenshot and clip a page names exists", () => {
        const shots = new Set(Object.keys(SHOTS));
        const clips = new Set(Object.keys(CLIPS));
        const missing: string[] = [];
        for (const p of ALL_PAGES) {
            for (const b of p.blocks) {
                if (b.t === "shot" && !shots.has(b.id))
                    missing.push(`${p.slug}: shot ${b.id}`);
                if (b.t === "clip" && !clips.has(b.id))
                    missing.push(`${p.slug}: clip ${b.id}`);
                if (b.t === "steps") {
                    for (const st of b.items) {
                        if (st.shot && !shots.has(st.shot))
                            missing.push(`${p.slug}: shot ${st.shot}`);
                    }
                }
            }
        }
        for (const t of TOUR)
            if (!clips.has(t.clip)) missing.push(`tour: clip ${t.clip}`);
        // Every tour card's clip has a small copy, for the cards' narrow column.
        for (const t of TOUR) {
            const c = (CLIPS as Record<string, { sm?: boolean }>)[t.clip];
            if (c && !c.sm) missing.push(`tour: no small copy of ${t.clip}`);
        }
        // Every clip has its still (reduced motion), and its small copy if it says so.
        const dir = path.join(__dirname, "../public/images/quickdb-docs/clips");
        for (const id of clips) {
            const sm = (CLIPS as Record<string, { sm?: boolean }>)[id].sm;
            for (const f of [
                `${id}.webp`,
                `${id}-still.webp`,
                ...(sm ? [`${id}-sm.webp`] : []),
            ]) {
                if (!fs.existsSync(path.join(dir, f)))
                    missing.push(`file ${f}`);
            }
        }
        assert.deepEqual(missing, []);
    });
});
