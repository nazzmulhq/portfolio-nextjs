import { plain } from "./Inline";
import { AI_MCP } from "./pages/ai";
import { CONNECTIONS } from "./pages/connections";
import { DATA } from "./pages/data";
import { GET_STARTED } from "./pages/getStarted";
import { QUERY } from "./pages/query";
import { REFERENCE } from "./pages/reference";
import { SCHEMA } from "./pages/schema";
import { TOOLS } from "./pages/tools";
import { VISUALIZE } from "./pages/visualize";
import type { DocPage, DocSection } from "./types";

/** Every page, as the content files group them (by URL area). */
export const SOURCE_SECTIONS: DocSection[] = [
    GET_STARTED,
    CONNECTIONS,
    QUERY,
    DATA,
    VISUALIZE,
    SCHEMA,
    TOOLS,
    AI_MCP,
    REFERENCE,
];

const BY_SLUG = new Map(
    SOURCE_SECTIONS.flatMap(s => s.pages).map(p => [p.slug, p]),
);

function group(title: string, slugs: string[]): DocSection {
    return {
        title,
        pages: slugs.map(slug => {
            const page = BY_SLUG.get(slug);
            if (!page) throw new Error(`Unknown guide page: ${slug}`);
            return page;
        }),
    };
}

/**
 * Sidebar order = reading order (drives Previous / Next too). After the
 * getting-started and connection pages, the groups and their order follow
 * QuickDB's Tools view: Dashboard, Query, Import / Export & Backup, Compare &
 * Move Data, Insights & Health, Design & Generate, Security, AI, MCP. URLs
 * keep their own areas (query/, data/, schema/…), so regrouping never moves
 * a page. tests/quickdb-docs.test.ts checks every page appears exactly once.
 */
export const SECTIONS: DocSection[] = [
    GET_STARTED,
    CONNECTIONS,
    group("Tables", [
        "data/table-viewer",
        "data/edit",
        "data/relationships",
        "schema/designer",
    ]),
    group("Dashboard & charts", [
        "visualize/dashboards",
        "visualize/charts",
        "visualize/gallery",
    ]),
    group("Query", [
        "query/console",
        "query/autocomplete",
        "query/builder",
        "schema/erd",
        "visualize/pivot-aggregate",
        "query/history",
    ]),
    group("Import / Export & Backup", ["data/import-export", "data/backup"]),
    group("Compare & Move Data", [
        "data/compare",
        "schema/compare",
        "data/seed",
    ]),
    group("Insights & Health", [
        "tools/health",
        "tools/performance",
        "tools/jobs",
    ]),
    group("Design & Generate", ["schema/generate"]),
    group("Security", ["tools/users"]),
    group("AI", ["ai/settings", "ai/assistants", "tools/ml"]),
    group("MCP", ["mcp/tools", "mcp/setup"]),
    REFERENCE,
];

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
