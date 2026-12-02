import { plain } from "./Inline";
import { AI_MCP } from "./pages/ai";
import { CONNECTIONS } from "./pages/connections";
import { DATA } from "./pages/data";
import { GET_STARTED } from "./pages/getStarted";
import { QUERY } from "./pages/query";
import { REFERENCE } from "./pages/reference";
import { SCHEMA } from "./pages/schema";
import { TOOL_PAGES } from "./pages/toolPages";
import { TOOLS } from "./pages/tools";
import { VISUALIZE } from "./pages/visualize";
import type { DocPage, DocSection } from "./types";

/** Every page, as the content files hold them (grouped by URL area). */
export const SOURCE_PAGES: DocPage[] = [
    ...[GET_STARTED, CONNECTIONS, QUERY, DATA, VISUALIZE, SCHEMA, TOOLS]
        .concat([AI_MCP, REFERENCE])
        .flatMap(s => s.pages),
    ...TOOL_PAGES,
];

const BY_SLUG = new Map(SOURCE_PAGES.map(p => [p.slug, p]));

function page(slug: string): DocPage {
    const p = BY_SLUG.get(slug);
    if (!p) throw new Error(`Unknown guide page: ${slug}`);
    return p;
}

/* ── The sidebar: the same views, groups, names, icons and order as the
   QuickDB extension's own sidebar (Connections, Tools with its groups,
   Query History, Saved Queries), plus the guide's own sections. ── */

/** A page in the sidebar; `icon` is a Codicon name (see codicons.svg). */
export interface NavLeaf {
    slug: string;
    icon?: string;
    /** Coloured icon, like the Tools view's top-level Dashboard item. */
    color?: NavGroup["color"];
}

/** A collapsible group, like the Tools view's "Query" or "AI". */
export interface NavGroup {
    title: string;
    icon: string;
    /** One of the Tools view's chart colours. */
    color: "green" | "purple" | "yellow" | "orange" | "blue" | "red";
    items: NavLeaf[];
}

export interface NavSection {
    title: string;
    items: (NavLeaf | NavGroup)[];
}

export const isGroup = (i: NavLeaf | NavGroup): i is NavGroup => "items" in i;

const leaves = (slugs: string[]): NavLeaf[] => slugs.map(slug => ({ slug }));

export const NAV: NavSection[] = [
    {
        title: "Get started",
        items: leaves([
            "get-started/install",
            "get-started/connect",
            "get-started/first-query",
            "get-started/interface",
        ]),
    },
    {
        title: "Connections",
        items: leaves([
            "connections/create",
            "connections/ssl-ssh",
            "connections/manage",
            "connections/explorer",
            "data/table-viewer",
            "data/edit",
            "data/relationships",
            "schema/designer",
        ]),
    },
    {
        title: "Tools",
        items: [
            { slug: "visualize/dashboards", icon: "graph", color: "orange" },
            {
                title: "Query",
                icon: "terminal",
                color: "green",
                items: [
                    { slug: "query/console", icon: "terminal" },
                    { slug: "query/builder", icon: "circuit-board" },
                    { slug: "schema/erd", icon: "type-hierarchy-sub" },
                    { slug: "query/aggregation", icon: "combine" },
                    { slug: "query/pivot", icon: "table" },
                    { slug: "query/snippets", icon: "symbol-snippet" },
                ],
            },
            {
                title: "Import / Export & Backup",
                icon: "arrow-swap",
                color: "purple",
                items: [
                    { slug: "data/import", icon: "cloud-download" },
                    { slug: "data/export", icon: "cloud-upload" },
                    { slug: "data/backup", icon: "archive" },
                    { slug: "data/restore", icon: "redo" },
                    { slug: "data/transfer", icon: "arrow-swap" },
                ],
            },
            {
                title: "Compare & Move Data",
                icon: "diff",
                color: "yellow",
                items: [
                    { slug: "data/compare", icon: "diff" },
                    { slug: "schema/compare", icon: "git-compare" },
                    { slug: "data/seed", icon: "beaker" },
                ],
            },
            {
                title: "Insights & Health",
                icon: "pulse",
                color: "orange",
                items: [
                    { slug: "tools/health", icon: "pulse" },
                    { slug: "tools/profile", icon: "graph-line" },
                    { slug: "tools/indexes", icon: "list-tree" },
                    { slug: "tools/profiler", icon: "watch" },
                    { slug: "tools/monitor", icon: "dashboard" },
                    { slug: "tools/monitoring", icon: "history" },
                    { slug: "tools/jobs", icon: "calendar" },
                ],
            },
            {
                title: "Design & Generate",
                icon: "tools",
                color: "green",
                items: [
                    { slug: "schema/code", icon: "symbol-structure" },
                    { slug: "schema/docs", icon: "book" },
                    { slug: "schema/migrations", icon: "versions" },
                ],
            },
            {
                title: "Security",
                icon: "shield",
                color: "blue",
                items: [{ slug: "tools/users", icon: "organization" }],
            },
            {
                title: "AI",
                icon: "sparkle",
                color: "yellow",
                items: [
                    { slug: "ai/settings", icon: "settings-gear" },
                    { slug: "ai/sql", icon: "sparkle" },
                    { slug: "ai/chat", icon: "comment-discussion" },
                    { slug: "ai/advisor", icon: "lightbulb-sparkle" },
                    { slug: "ai/quality", icon: "search-fuzzy" },
                    { slug: "tools/ml", icon: "beaker" },
                ],
            },
            {
                title: "MCP",
                icon: "plug",
                color: "red",
                items: [
                    { slug: "mcp/tools", icon: "extensions" },
                    { slug: "mcp/setup", icon: "rocket" },
                ],
            },
        ],
    },
    {
        title: "Query History",
        items: [{ slug: "query/history", icon: "history" }],
    },
    {
        title: "Saved Queries",
        items: [{ slug: "query/saved", icon: "star-full" }],
    },
    {
        title: "Charts",
        items: leaves(["visualize/charts", "visualize/gallery"]),
    },
    {
        title: "More features",
        items: leaves(["query/autocomplete"]),
    },
    {
        title: "Reference",
        items: leaves([
            "reference/databases",
            "reference/commands",
            "reference/shortcuts",
            "reference/settings",
            "reference/troubleshooting",
        ]),
    },
];

/**
 * Sections for breadcrumbs, search labels and the home page's cards: the
 * sidebar's sections, with the Tools view's Dashboard and each of its groups
 * as sections of their own. Their order is the reading order (Previous / Next).
 */
export const SECTIONS: DocSection[] = NAV.flatMap(sec => {
    const own = sec.items.filter(i => !isGroup(i)) as NavLeaf[];
    if (!sec.items.some(isGroup)) {
        return [{ title: sec.title, pages: own.map(l => page(l.slug)) }];
    }
    return sec.items.map(i =>
        isGroup(i)
            ? { title: i.title, pages: i.items.map(l => page(l.slug)) }
            : { title: page(i.slug).title, pages: [page(i.slug)] },
    );
});

/** Each page's Codicon (and colour), and each Tools-view group's, from NAV. */
export const PAGE_ICON = new Map<string, { icon: string; color?: string }>();
export const GROUP_ICON = new Map<string, { icon: string; color: string }>();
for (const sec of NAV) {
    for (const item of sec.items) {
        if (isGroup(item)) {
            GROUP_ICON.set(item.title, { icon: item.icon, color: item.color });
            for (const l of item.items) {
                if (l.icon)
                    PAGE_ICON.set(l.slug, { icon: l.icon, color: l.color });
            }
        } else if (item.icon) {
            PAGE_ICON.set(item.slug, { icon: item.icon, color: item.color });
        }
    }
}

export const DOCS_BASE = "/quickdb";
/** The QuickDB build these pages and screenshots describe. */
export const DOCS_VERSION = "1.2.27";

export const ALL_PAGES: DocPage[] = SECTIONS.flatMap(s => s.pages);

export const docHref = (slug: string) => `${DOCS_BASE}/${slug}`;

export function findPage(slug: string): DocPage | undefined {
    return ALL_PAGES.find(p => p.slug === slug);
}

export function sectionOf(slug: string): DocSection | undefined {
    return SECTIONS.find(s => s.pages.some(p => p.slug === slug));
}

export function neighbors(slug: string): { prev?: DocPage; next?: DocPage } {
    const i = ALL_PAGES.findIndex(p => p.slug === slug);
    return {
        prev: i > 0 ? ALL_PAGES[i - 1] : undefined,
        next: i >= 0 ? ALL_PAGES[i + 1] : undefined,
    };
}

export interface SearchEntry {
    title: string;
    section: string;
    href: string;
    /** Headings + lead, lower-cased, for matching. */
    text: string;
}

/** Small index shipped to the client search box: titles, leads and headings only. */
export const SEARCH_INDEX: SearchEntry[] = SECTIONS.flatMap(s =>
    s.pages.map(p => ({
        title: p.title,
        section: s.title,
        href: docHref(p.slug),
        text: [
            p.title,
            p.lead,
            ...p.blocks.flatMap(b =>
                b.t === "h2" || b.t === "h3"
                    ? [b.text]
                    : b.t === "steps"
                      ? b.items.map(it => it.title)
                      : [],
            ),
        ]
            .map(plain)
            .join(" · ")
            .toLowerCase(),
    })),
);
