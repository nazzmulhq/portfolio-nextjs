import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { SERIES_KEYS, type SeriesKey } from "../src/lib/blog/series";

// The blog's content is generated (scripts/blog/). These checks catch an
// importer change that drops a page, breaks the sidebar or leaves a link
// pointing at a post or asset that does not exist.

const ROOT = path.join(__dirname, "..");
const CONTENT = path.join(ROOT, "src/content/blog");

interface NavNode {
    title: string;
    slug?: string;
    children?: NavNode[];
}

interface Meta {
    nav: NavNode[];
    order: string[];
    pages: Record<string, { title: string; toc: { id: string }[] }>;
}

const meta = (key: SeriesKey): Meta =>
    JSON.parse(fs.readFileSync(path.join(CONTENT, key, "meta.json"), "utf8"));

const fileOf = (slug: string) => `${slug.replaceAll("/", "__") || "index"}.html`;

const html = (key: SeriesKey, slug: string) =>
    fs.readFileSync(path.join(CONTENT, key, "pages", fileOf(slug)), "utf8");

const navSlugs = (nodes: NavNode[]): string[] =>
    nodes.flatMap(n => [
        ...(n.slug !== undefined ? [n.slug] : []),
        ...navSlugs(n.children ?? []),
    ]);

const ids = (page: string) =>
    new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));

describe("blog content", () => {
    for (const key of SERIES_KEYS) {
        const m = meta(key);

        it(`${key}: every post in the order has metadata and a page`, () => {
            assert.ok(m.order.length > 0);
            assert.equal(new Set(m.order).size, m.order.length, "duplicate slug");
            for (const slug of m.order) {
                assert.ok(m.pages[slug], `no metadata for "${slug}"`);
                assert.ok(m.pages[slug].title, `no title for "${slug}"`);
                assert.ok(
                    fs.existsSync(path.join(CONTENT, key, "pages", fileOf(slug))),
                    `no page file for "${slug}"`,
                );
            }
        });

        it(`${key}: the sidebar lists every post exactly once`, () => {
            const inNav = navSlugs(m.nav).filter(s => s !== "");
            assert.equal(new Set(inNav).size, inNav.length, "slug twice in nav");
            assert.deepEqual(
                [...inNav].sort(),
                m.order.filter(s => s !== "").sort(),
            );
        });

        it(`${key}: table-of-contents entries point at real headings`, () => {
            for (const slug of m.order) {
                const have = ids(html(key, slug));
                for (const t of m.pages[slug].toc) {
                    assert.ok(have.has(t.id), `${key}/${slug}: no #${t.id}`);
                }
            }
        });
    }

    it("internal /blog links resolve to a post", () => {
        const known = new Map(SERIES_KEYS.map(k => [k, meta(k)] as const));
        const broken: string[] = [];
        for (const key of SERIES_KEYS) {
            for (const slug of known.get(key)!.order) {
                for (const [, href] of html(key, slug).matchAll(
                    /href="(\/blog\/[^"#?]*)/g,
                )) {
                    const [series, ...rest] = href
                        .slice("/blog/".length)
                        .replace(/\/$/, "")
                        .split("/");
                    const target = known.get(series as SeriesKey);
                    const targetSlug = decodeURIComponent(rest.join("/"));
                    if (!target || !(targetSlug in target.pages)) {
                        broken.push(`${key}/${slug} -> ${href}`);
                    }
                }
            }
        }
        assert.deepEqual(broken, []);
    });

    it("blog assets referenced by posts exist", () => {
        const missing: string[] = [];
        for (const key of SERIES_KEYS) {
            for (const slug of meta(key).order) {
                for (const [, src] of html(key, slug).matchAll(
                    /(?:src|href)="(\/blog-assets\/[^"#?]+)/g,
                )) {
                    const file = path.join(ROOT, "public", decodeURIComponent(src));
                    if (!fs.existsSync(file)) missing.push(`${key}/${slug}: ${src}`);
                }
            }
        }
        assert.deepEqual(missing, []);
    });

    it("posts carry no scripts, inline handlers or frames", () => {
        for (const key of SERIES_KEYS) {
            for (const slug of meta(key).order) {
                const page = html(key, slug);
                assert.ok(!/<script\b/i.test(page), `${key}/${slug}: <script>`);
                assert.ok(!/<iframe\b/i.test(page), `${key}/${slug}: <iframe>`);
                // Inside real tags only: code samples show escaped HTML.
                assert.ok(
                    !/<[a-z][^>]*\son[a-z]+\s*=/i.test(page),
                    `${key}/${slug}: inline event handler`,
                );
                assert.ok(
                    !/<[a-z][^>]*=\s*["']?\s*javascript:/i.test(page),
                    `${key}/${slug}: javascript: URL`,
                );
            }
        }
    });
});
