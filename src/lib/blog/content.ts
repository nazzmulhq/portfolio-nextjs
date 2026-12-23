import fs from "node:fs";
import path from "node:path";
import {
    SERIES_KEYS,
    type SeriesKey,
    postHref,
} from "./series";

/**
 * Reads the generated blog content (src/content/blog/<series>/). Everything
 * here runs at build time only: every blog page is prerendered.
 */

interface TocEntry {
    id: string;
    text: string;
    level: number;
}

interface PostMeta {
    title: string;
    /** Title with inline markup (e.g. <code>), when it has any. */
    titleHtml?: string;
    description: string;
    /** The original English page, when there is one. */
    english?: string;
    /** Lesson number shown above the title (ML series). */
    eyebrow?: string;
    toc: TocEntry[];
}

interface NavNode {
    title: string;
    slug?: string;
    children?: NavNode[];
}

interface SeriesMeta {
    nav: NavNode[];
    order: string[];
    pages: Record<string, PostMeta>;
}

const CONTENT = path.join(process.cwd(), "src", "content", "blog");

const cache = new Map<SeriesKey, SeriesMeta>();

export function seriesMeta(key: SeriesKey): SeriesMeta {
    const read = () =>
        JSON.parse(
            fs.readFileSync(path.join(CONTENT, key, "meta.json"), "utf8"),
        ) as SeriesMeta;
    if (process.env.NODE_ENV === "development") return read();
    let meta = cache.get(key);
    if (!meta) {
        meta = read();
        cache.set(key, meta);
    }
    return meta;
}

const fileOf = (slug: string) => `${slug.replaceAll("/", "__") || "index"}.html`;

export function postHtml(key: SeriesKey, slug: string): string {
    return fs.readFileSync(
        path.join(CONTENT, key, "pages", fileOf(slug)),
        "utf8",
    );
}

export function findPost(key: SeriesKey, slug: string) {
    return seriesMeta(key).pages[slug];
}

export function allPostParams() {
    return SERIES_KEYS.flatMap(series =>
        seriesMeta(series).order.map(slug => ({ series, slug })),
    );
}

export function postCount(key: SeriesKey) {
    return seriesMeta(key).order.length;
}

export function neighbors(key: SeriesKey, slug: string) {
    const { order, pages } = seriesMeta(key);
    const i = order.indexOf(slug);
    const at = (j: number) =>
        j >= 0 && j < order.length
            ? { slug: order[j], title: pages[order[j]].title }
            : undefined;
    return { prev: at(i - 1), next: at(i + 1) };
}

/** Sidebar groups that lead to a post, outermost first. */
export function trail(key: SeriesKey, slug: string): NavNode[] {
    const walk = (nodes: NavNode[], acc: NavNode[]): NavNode[] | null => {
        for (const n of nodes) {
            if (n.slug === slug) return acc;
            if (n.children) {
                const hit = walk(n.children, [...acc, n]);
                if (hit) return hit;
            }
        }
        return null;
    };
    return walk(seriesMeta(key).nav, []) ?? [];
}

/** Sidebar tree without the home page (the sidebar links to it itself). */
export function sidebarNav(key: SeriesKey): NavNode[] {
    const strip = (nodes: NavNode[]): NavNode[] =>
        nodes.flatMap(n => {
            if (n.slug === "" && !n.children) return [];
            const node: NavNode = { title: n.title };
            if (n.slug !== undefined && n.slug !== "") node.slug = n.slug;
            if (n.children) node.children = strip(n.children);
            return [node];
        });
    return strip(seriesMeta(key).nav);
}

interface SearchEntry {
    /** Post slug. */
    s: string;
    /** Post title. */
    t: string;
    /** Section headings: [id, text]. */
    h: [string, string][];
}

/** A compact index for the series search box (titles and h2 headings). */
export function searchIndex(key: SeriesKey): SearchEntry[] {
    const { order, pages } = seriesMeta(key);
    return order.map(slug => ({
        s: slug,
        t: pages[slug].title,
        h: pages[slug].toc
            .filter(e => e.level === 2)
            .slice(0, 60)
            .map(e => [e.id, e.text] as [string, string]),
    }));
}

/** Top-level sidebar groups with how many posts each holds (blog index). */
export function seriesOutline(key: SeriesKey) {
    const count = (n: NavNode): number =>
        (n.slug !== undefined ? 1 : 0) +
        (n.children ?? []).reduce((a, c) => a + count(c), 0);
    return seriesMeta(key)
        .nav.filter(n => n.slug !== "")
        .map(n => ({
            title: n.title,
            href: n.slug !== undefined ? postHref(key, n.slug) : undefined,
            first: firstSlug(n),
            count: count(n),
        }));
}

function firstSlug(n: NavNode): string | undefined {
    if (n.slug !== undefined) return n.slug;
    for (const c of n.children ?? []) {
        const s = firstSlug(c);
        if (s !== undefined) return s;
    }
    return undefined;
}
